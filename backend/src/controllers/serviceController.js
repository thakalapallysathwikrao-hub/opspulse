const Service = require('../models/Service');
const Incident = require('../models/Incident');
const Deployment = require('../models/Deployment');
const ActivityLog = require('../models/ActivityLog');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const createService = asyncHandler(async (req, res) => {
  const { name, description, environment, status, ownerTeam, repositoryUrl, actorName } = req.body;

  const existing = await Service.findOne({ name: new RegExp(`^${escapeRegex(name.trim())}$`, 'i') });
  if (existing) {
    throw new ApiError(409, `Service "${name}" already exists.`);
  }

  const service = await Service.create({
    name,
    description,
    environment,
    status: status || 'Operational',
    ownerTeam,
    repositoryUrl: repositoryUrl || '',
  });

  await ActivityLog.create({
    action: 'service_created',
    message: `Service "${service.name}" registered in ${service.environment} (${service.status}).`,
    actorName: actorName || service.ownerTeam,
    service: service._id,
    metadata: { environment: service.environment, status: service.status },
  });

  res.status(201).json({
    success: true,
    message: 'Service created successfully.',
    data: service,
  });
});

const getServices = asyncHandler(async (req, res) => {
  const { search, environment, status } = req.query;
  const filter = {};

  if (environment) filter.environment = environment;
  if (status) filter.status = status;
  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: regex }, { description: regex }, { ownerTeam: regex }];
  }

  const services = await Service.find(filter).sort({ createdAt: -1 }).lean();

  const [incidentAgg, deploymentAgg] = await Promise.all([
    Incident.aggregate([
      {
        $group: {
          _id: '$service',
          totalIncidents: { $sum: 1 },
          activeIncidents: {
            $sum: { $cond: [{ $ne: ['$status', 'Resolved'] }, 1, 0] },
          },
          criticalIncidents: {
            $sum: {
              $cond: [
                { $and: [{ $ne: ['$status', 'Resolved'] }, { $eq: ['$severity', 'Critical'] }] },
                1,
                0,
              ],
            },
          },
        },
      },
    ]),
    Deployment.aggregate([
      {
        $group: {
          _id: '$service',
          totalDeployments: { $sum: 1 },
          lastDeploymentAt: { $max: '$deployedAt' },
        },
      },
    ]),
  ]);

  const incidentMap = new Map(incidentAgg.map((item) => [String(item._id), item]));
  const deploymentMap = new Map(deploymentAgg.map((item) => [String(item._id), item]));

  const data = services.map((service) => {
    const inc = incidentMap.get(String(service._id));
    const dep = deploymentMap.get(String(service._id));
    return {
      ...service,
      metrics: {
        totalIncidents: inc?.totalIncidents || 0,
        activeIncidents: inc?.activeIncidents || 0,
        criticalIncidents: inc?.criticalIncidents || 0,
        totalDeployments: dep?.totalDeployments || 0,
        lastDeploymentAt: dep?.lastDeploymentAt || null,
      },
    };
  });

  res.status(200).json({
    success: true,
    count: data.length,
    data,
  });
});

const getServiceById = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id).lean();
  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  const [incidents, deployments, activityLogs] = await Promise.all([
    Incident.find({ service: service._id })
      .sort({ reportedAt: -1 })
      .populate('assignedTo', 'name email role avatarInitials avatarColor')
      .lean(),
    Deployment.find({ service: service._id })
      .sort({ deployedAt: -1 })
      .populate('deployedBy', 'name email role avatarInitials avatarColor')
      .lean(),
    ActivityLog.find({ service: service._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  ]);

  const activeIncidents = incidents.filter((i) => i.status !== 'Resolved').length;
  const resolvedIncidents = incidents.filter((i) => i.status === 'Resolved').length;
  const successfulDeployments = deployments.filter((d) => d.status === 'Success').length;
  const failedDeployments = deployments.filter((d) => d.status === 'Failed').length;
  const completedDeployments = successfulDeployments + failedDeployments;

  res.status(200).json({
    success: true,
    data: {
      ...service,
      metrics: {
        totalIncidents: incidents.length,
        activeIncidents,
        resolvedIncidents,
        totalDeployments: deployments.length,
        successfulDeployments,
        failedDeployments,
        deploymentSuccessRate:
          completedDeployments > 0
            ? Math.round((successfulDeployments / completedDeployments) * 1000) / 10
            : 0,
      },
      incidents,
      deployments,
      activityLogs,
    },
  });
});

const updateService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  const previousStatus = service.status;
  const allowedFields = ['name', 'description', 'environment', 'status', 'ownerTeam', 'repositoryUrl'];
  const changedFields = [];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined && req.body[field] !== service[field]) {
      service[field] = req.body[field];
      changedFields.push(field);
    }
  }

  if (changedFields.includes('name')) {
    const duplicate = await Service.findOne({
      _id: { $ne: service._id },
      name: new RegExp(`^${escapeRegex(service.name.trim())}$`, 'i'),
    });
    if (duplicate) {
      throw new ApiError(409, `Another service named "${service.name}" already exists.`);
    }
  }

  await service.save();

  if (changedFields.length > 0) {
    const isStatusChange = changedFields.includes('status') && previousStatus !== service.status;
    await ActivityLog.create({
      action: isStatusChange ? 'service_status_changed' : 'service_updated',
      message: isStatusChange
        ? `Service "${service.name}" status changed from ${previousStatus} to ${service.status}.`
        : `Service "${service.name}" updated (${changedFields.join(', ')}).`,
      actorName: req.body.actorName || 'Workspace Operator',
      service: service._id,
      metadata: {
        changedFields,
        ...(isStatusChange ? { from: previousStatus, to: service.status } : {}),
      },
    });
  }

  res.status(200).json({
    success: true,
    message: 'Service updated successfully.',
    data: service,
  });
});

const updateServiceStatus = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  const previousStatus = service.status;
  service.status = req.body.status;
  await service.save();

  if (previousStatus !== service.status) {
    await ActivityLog.create({
      action: 'service_status_changed',
      message: `Service "${service.name}" status changed from ${previousStatus} to ${service.status}.`,
      actorName: req.body.actorName || 'Workspace Operator',
      service: service._id,
      metadata: { from: previousStatus, to: service.status },
    });
  }

  res.status(200).json({
    success: true,
    message: `Service status updated to ${service.status}.`,
    data: service,
  });
});

const deleteService = asyncHandler(async (req, res) => {
  const service = await Service.findById(req.params.id);
  if (!service) {
    throw new ApiError(404, 'Service not found.');
  }

  const force = req.query.force === 'true';
  const [incidentCount, deploymentCount] = await Promise.all([
    Incident.countDocuments({ service: service._id }),
    Deployment.countDocuments({ service: service._id }),
  ]);

  if (!force && (incidentCount > 0 || deploymentCount > 0)) {
    throw new ApiError(
      409,
      `Cannot delete "${service.name}" because it has ${incidentCount} incident(s) and ${deploymentCount} deployment(s) linked to it. Reassign or confirm force deletion.`,
      { incidentCount, deploymentCount }
    );
  }

  if (force) {
    const relatedIncidents = await Incident.find({ service: service._id }).select('_id').lean();
    const incidentIds = relatedIncidents.map((i) => i._id);
    await Promise.all([
      ActivityLog.deleteMany({
        $or: [{ service: service._id }, { incident: { $in: incidentIds } }],
      }),
      Incident.deleteMany({ service: service._id }),
      Deployment.deleteMany({ service: service._id }),
    ]);
  }

  await service.deleteOne();

  await ActivityLog.create({
    action: 'service_deleted',
    message: `Service "${service.name}" was deleted${force ? ' along with its associated records' : ''}.`,
    actorName: req.body?.actorName || 'Workspace Operator',
    metadata: { serviceName: service.name, force, incidentCount, deploymentCount },
  });

  res.status(200).json({
    success: true,
    message: `Service "${service.name}" deleted successfully.`,
  });
});

module.exports = {
  createService,
  getServices,
  getServiceById,
  updateService,
  updateServiceStatus,
  deleteService,
};
