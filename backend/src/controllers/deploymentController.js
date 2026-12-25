const Deployment = require('../models/Deployment');
const Service = require('../models/Service');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const { generateSequentialKey } = require('../utils/keyGenerator');

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const populateDeploymentQuery = (query) =>
  query
    .populate('service', 'name environment status ownerTeam')
    .populate('deployedBy', 'name email role avatarInitials avatarColor');

const createDeployment = asyncHandler(async (req, res) => {
  const {
    service: serviceId,
    version,
    environment,
    status,
    deployedAt,
    deployedBy,
    deployedByName,
    releaseNotes,
  } = req.body;

  const serviceDoc = await Service.findById(serviceId);
  if (!serviceDoc) {
    throw new ApiError(404, 'Selected service does not exist.');
  }

  let userDoc = null;
  let finalDeployerName = deployedByName ? deployedByName.trim() : '';

  if (deployedBy) {
    userDoc = await User.findById(deployedBy);
    if (!userDoc) {
      throw new ApiError(404, 'Selected team member does not exist.');
    }
    if (!finalDeployerName) {
      finalDeployerName = userDoc.name;
    }
  }

  if (!finalDeployerName) {
    throw new ApiError(400, 'Deployed by name is required.');
  }

  const deploymentKey = await generateSequentialKey(Deployment, 'deploymentKey', 'DEP', 2001);

  const deployment = await Deployment.create({
    deploymentKey,
    service: serviceDoc._id,
    version,
    environment,
    status,
    deployedAt: deployedAt ? new Date(deployedAt) : new Date(),
    deployedBy: userDoc ? userDoc._id : null,
    deployedByName: finalDeployerName,
    releaseNotes: releaseNotes || '',
  });

  await ActivityLog.create({
    action: 'deployment_recorded',
    message: `Deployment ${deployment.deploymentKey} (${serviceDoc.name} ${deployment.version}) recorded in ${deployment.environment} as ${deployment.status}.`,
    actorName: finalDeployerName,
    service: serviceDoc._id,
    deployment: deployment._id,
    metadata: {
      deploymentKey: deployment.deploymentKey,
      version: deployment.version,
      environment: deployment.environment,
      status: deployment.status,
    },
  });

  const populated = await populateDeploymentQuery(Deployment.findById(deployment._id)).lean();

  res.status(201).json({
    success: true,
    message: 'Deployment record created successfully.',
    data: populated,
  });
});

const getDeployments = asyncHandler(async (req, res) => {
  const { search, environment, status, service } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);

  const filter = {};
  if (environment) filter.environment = environment;
  if (status) filter.status = status;
  if (service) filter.service = service;

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    const matchingServices = await Service.find({ name: regex }).select('_id').lean();
    const serviceIds = matchingServices.map((s) => s._id);

    filter.$or = [
      { deploymentKey: regex },
      { version: regex },
      { deployedByName: regex },
      { releaseNotes: regex },
      ...(serviceIds.length > 0 ? [{ service: { $in: serviceIds } }] : []),
    ];
  }

  const [deployments, total, statsAgg] = await Promise.all([
    populateDeploymentQuery(
      Deployment.find(filter)
        .sort({ deployedAt: -1, createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ).lean(),
    Deployment.countDocuments(filter),
    Deployment.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          success: { $sum: { $cond: [{ $eq: ['$status', 'Success'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const rawStats = statsAgg[0] || { total: 0, success: 0, failed: 0, inProgress: 0 };
  const completed = rawStats.success + rawStats.failed;
  const successRate = completed > 0 ? Math.round((rawStats.success / completed) * 1000) / 10 : 0;

  res.status(200).json({
    success: true,
    count: deployments.length,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
    stats: {
      total: rawStats.total,
      success: rawStats.success,
      failed: rawStats.failed,
      inProgress: rawStats.inProgress,
      successRate,
    },
    data: deployments,
  });
});

const getDeploymentById = asyncHandler(async (req, res) => {
  const deployment = await populateDeploymentQuery(Deployment.findById(req.params.id)).lean();
  if (!deployment) {
    throw new ApiError(404, 'Deployment record not found.');
  }

  const activityLogs = await ActivityLog.find({ deployment: deployment._id })
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({
    success: true,
    data: {
      ...deployment,
      activityLogs,
    },
  });
});

const updateDeploymentStatus = asyncHandler(async (req, res) => {
  const deployment = await Deployment.findById(req.params.id);
  if (!deployment) {
    throw new ApiError(404, 'Deployment record not found.');
  }

  const previousStatus = deployment.status;
  deployment.status = req.body.status;
  if (req.body.releaseNotes !== undefined) {
    deployment.releaseNotes = req.body.releaseNotes;
  }
  await deployment.save();

  await ActivityLog.create({
    action: 'deployment_updated',
    message: `Deployment ${deployment.deploymentKey} (${deployment.version}) status updated from ${previousStatus} to ${deployment.status}.`,
    actorName: req.body.actorName || deployment.deployedByName,
    service: deployment.service,
    deployment: deployment._id,
    metadata: { from: previousStatus, to: deployment.status },
  });

  const populated = await populateDeploymentQuery(Deployment.findById(deployment._id)).lean();

  res.status(200).json({
    success: true,
    message: `Deployment status updated to ${deployment.status}.`,
    data: populated,
  });
});

const deleteDeployment = asyncHandler(async (req, res) => {
  const deployment = await Deployment.findById(req.params.id);
  if (!deployment) {
    throw new ApiError(404, 'Deployment record not found.');
  }

  await ActivityLog.deleteMany({ deployment: deployment._id });
  await deployment.deleteOne();

  res.status(200).json({
    success: true,
    message: `Deployment ${deployment.deploymentKey} deleted successfully.`,
  });
});

module.exports = {
  createDeployment,
  getDeployments,
  getDeploymentById,
  updateDeploymentStatus,
  deleteDeployment,
};
