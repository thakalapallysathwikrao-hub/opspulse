const mongoose = require('mongoose');
const Incident = require('../models/Incident');
const Service = require('../models/Service');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const { generateSequentialKey } = require('../utils/keyGenerator');

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const populateIncidentQuery = (query) =>
  query
    .populate('service', 'name environment status ownerTeam')
    .populate('assignedTo', 'name email role team avatarInitials avatarColor');

const createIncident = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    service: serviceId,
    severity,
    status,
    assignedTo,
    reportedAt,
    resolutionNotes,
    actorName,
  } = req.body;

  const serviceDoc = await Service.findById(serviceId);
  if (!serviceDoc) {
    throw new ApiError(404, 'Selected service does not exist.');
  }

  let assignedUser = null;
  if (assignedTo) {
    assignedUser = await User.findById(assignedTo);
    if (!assignedUser) {
      throw new ApiError(404, 'Selected engineer does not exist.');
    }
  }

  const incidentKey = await generateSequentialKey(Incident, 'incidentKey', 'INC', 1001);

  const incident = await Incident.create({
    incidentKey,
    title,
    description,
    service: serviceDoc._id,
    severity,
    status: status || 'Open',
    assignedTo: assignedUser ? assignedUser._id : null,
    reportedAt: reportedAt ? new Date(reportedAt) : new Date(),
    resolutionNotes: resolutionNotes || '',
  });

  const actor = actorName || (assignedUser ? assignedUser.name : 'Workspace Operator');

  await ActivityLog.create({
    action: 'incident_created',
    message: `Incident ${incident.incidentKey} reported on ${serviceDoc.name} with ${incident.severity} severity.`,
    actorName: actor,
    incident: incident._id,
    service: serviceDoc._id,
    metadata: {
      incidentKey: incident.incidentKey,
      severity: incident.severity,
      status: incident.status,
    },
  });

  if (assignedUser) {
    await ActivityLog.create({
      action: 'incident_assigned',
      message: `${incident.incidentKey} assigned to ${assignedUser.name}.`,
      actorName: actor,
      incident: incident._id,
      service: serviceDoc._id,
      metadata: { assignedToId: assignedUser._id, assignedToName: assignedUser.name },
    });
  }

  const populated = await populateIncidentQuery(Incident.findById(incident._id)).lean();

  res.status(201).json({
    success: true,
    message: 'Incident created successfully.',
    data: populated,
  });
});

const getIncidents = asyncHandler(async (req, res) => {
  const { search, severity, status, service, assignedTo, sort = 'newest' } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);

  const filter = {};
  if (severity) filter.severity = severity;
  if (status) filter.status = status;
  if (service) {
    if (!mongoose.Types.ObjectId.isValid(service)) {
      throw new ApiError(400, 'Invalid service filter ID.');
    }
    filter.service = new mongoose.Types.ObjectId(service);
  }
  if (assignedTo === 'unassigned') {
    filter.assignedTo = null;
  } else if (assignedTo) {
    if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
      throw new ApiError(400, 'Invalid assignedTo filter ID.');
    }
    filter.assignedTo = new mongoose.Types.ObjectId(assignedTo);
  }

  if (search && search.trim()) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ title: regex }, { incidentKey: regex }, { description: regex }];
  }

  const sortMap = {
    newest: { reportedAt: -1, createdAt: -1 },
    oldest: { reportedAt: 1, createdAt: 1 },
    updated: { updatedAt: -1 },
    severity: { severityOrder: -1, reportedAt: -1 },
  };

  let incidents;
  let total;

  if (sort === 'severity') {
    const [items, count] = await Promise.all([
      Incident.aggregate([
        { $match: filter },
        {
          $addFields: {
            severityOrder: {
              $switch: {
                branches: [
                  { case: { $eq: ['$severity', 'Critical'] }, then: 4 },
                  { case: { $eq: ['$severity', 'High'] }, then: 3 },
                  { case: { $eq: ['$severity', 'Medium'] }, then: 2 },
                  { case: { $eq: ['$severity', 'Low'] }, then: 1 },
                ],
                default: 0,
              },
            },
          },
        },
        { $sort: { severityOrder: -1, reportedAt: -1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
      ]),
      Incident.countDocuments(filter),
    ]);
    incidents = await Incident.populate(items, [
      { path: 'service', select: 'name environment status ownerTeam' },
      { path: 'assignedTo', select: 'name email role team avatarInitials avatarColor' },
    ]);
    total = count;
  } else {
    const sortQuery = sortMap[sort] || sortMap.newest;
    [incidents, total] = await Promise.all([
      populateIncidentQuery(
        Incident.find(filter)
          .sort(sortQuery)
          .skip((page - 1) * limit)
          .limit(limit)
      ).lean(),
      Incident.countDocuments(filter),
    ]);
  }

  // Summary counts for filter strip
  const summaryAgg = await Incident.aggregate([
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        open: { $sum: { $cond: [{ $eq: ['$status', 'Open'] }, 1, 0] } },
        investigating: { $sum: { $cond: [{ $eq: ['$status', 'Investigating'] }, 1, 0] } },
        resolved: { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
        criticalOpen: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$severity', 'Critical'] }, { $ne: ['$status', 'Resolved'] }] },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const summary = summaryAgg[0] || {
    total: 0,
    open: 0,
    investigating: 0,
    resolved: 0,
    criticalOpen: 0,
  };
  delete summary._id;

  res.status(200).json({
    success: true,
    count: incidents.length,
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
    summary,
    data: incidents,
  });
});

const getIncidentById = asyncHandler(async (req, res) => {
  const incident = await populateIncidentQuery(Incident.findById(req.params.id)).lean();
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }

  const activityLogs = await ActivityLog.find({ incident: incident._id })
    .sort({ createdAt: -1 })
    .lean();

  // Provide live elapsed time when not resolved yet
  const elapsedMinutes =
    incident.status === 'Resolved' && incident.resolutionTimeMinutes !== null
      ? incident.resolutionTimeMinutes
      : Math.max(0, Math.round((Date.now() - new Date(incident.reportedAt).getTime()) / 60000));

  res.status(200).json({
    success: true,
    data: {
      ...incident,
      elapsedMinutes,
      activityLogs,
    },
  });
});

const updateIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }

  const previousStatus = incident.status;
  const previousSeverity = incident.severity;
  const previousAssignedTo = incident.assignedTo ? String(incident.assignedTo) : null;
  const changedFields = [];

  if (req.body.service !== undefined && String(req.body.service) !== String(incident.service)) {
    const serviceDoc = await Service.findById(req.body.service);
    if (!serviceDoc) {
      throw new ApiError(404, 'Selected service does not exist.');
    }
    incident.service = serviceDoc._id;
    changedFields.push('service');
  }

  let newAssignedUser = null;
  if (req.body.assignedTo !== undefined) {
    const targetId = req.body.assignedTo === '' ? null : req.body.assignedTo;
    const currentId = incident.assignedTo ? String(incident.assignedTo) : null;
    if (String(targetId || '') !== String(currentId || '')) {
      if (targetId) {
        newAssignedUser = await User.findById(targetId);
        if (!newAssignedUser) {
          throw new ApiError(404, 'Selected engineer does not exist.');
        }
        incident.assignedTo = newAssignedUser._id;
      } else {
        incident.assignedTo = null;
      }
      changedFields.push('assignedTo');
    }
  }

  const scalarFields = ['title', 'description', 'severity', 'status', 'resolutionNotes'];
  for (const field of scalarFields) {
    if (req.body[field] !== undefined && req.body[field] !== incident[field]) {
      incident[field] = req.body[field];
      changedFields.push(field);
    }
  }

  await incident.save();

  const actor = req.body.actorName || 'Workspace Operator';

  if (changedFields.includes('status') && previousStatus !== incident.status) {
    const isResolved = incident.status === 'Resolved';
    await ActivityLog.create({
      action: isResolved ? 'incident_resolved' : 'status_changed',
      message: isResolved
        ? `Status changed from ${previousStatus} to Resolved. Resolution time: ${incident.resolutionTimeMinutes} min.`
        : `Status changed from ${previousStatus} to ${incident.status}.`,
      actorName: actor,
      incident: incident._id,
      service: incident.service,
      metadata: { from: previousStatus, to: incident.status },
    });
  }

  if (changedFields.includes('assignedTo')) {
    const currentAssignedId = incident.assignedTo ? String(incident.assignedTo) : null;
    if (previousAssignedTo !== currentAssignedId) {
      await ActivityLog.create({
        action: 'incident_assigned',
        message: newAssignedUser
          ? `Assigned engineer updated to ${newAssignedUser.name}.`
          : 'Incident unassigned.',
        actorName: actor,
        incident: incident._id,
        service: incident.service,
        metadata: {
          assignedToId: currentAssignedId,
          assignedToName: newAssignedUser ? newAssignedUser.name : null,
        },
      });
    }
  }

  const nonSpecialChanges = changedFields.filter((f) => f !== 'status' && f !== 'assignedTo');
  if (nonSpecialChanges.length > 0) {
    const sevNote =
      changedFields.includes('severity') && previousSeverity !== incident.severity
        ? ` Severity changed from ${previousSeverity} to ${incident.severity}.`
        : '';
    await ActivityLog.create({
      action: 'incident_updated',
      message: `Incident details updated (${nonSpecialChanges.join(', ')}).${sevNote}`,
      actorName: actor,
      incident: incident._id,
      service: incident.service,
      metadata: { changedFields: nonSpecialChanges },
    });
  }

  const populated = await populateIncidentQuery(Incident.findById(incident._id)).lean();

  res.status(200).json({
    success: true,
    message: 'Incident updated successfully.',
    data: populated,
  });
});

const updateIncidentStatus = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }

  const { status, resolutionNotes, note, actorName } = req.body;
  const previousStatus = incident.status;
  const actor = actorName || 'Workspace Operator';

  incident.status = status;
  if (resolutionNotes !== undefined) {
    incident.resolutionNotes = resolutionNotes;
  }

  await incident.save();

  if (previousStatus !== status || note || (status === 'Resolved' && resolutionNotes)) {
    const isResolved = status === 'Resolved';
    let message = `Status changed from ${previousStatus} to ${status}.`;
    if (isResolved) {
      message = `Incident resolved (${previousStatus} → Resolved). Resolution time: ${incident.resolutionTimeMinutes} min.`;
      if (resolutionNotes) {
        message += ` Notes: ${resolutionNotes}`;
      }
    } else if (note) {
      message += ` ${note}`;
    }

    await ActivityLog.create({
      action: isResolved ? 'incident_resolved' : 'status_changed',
      message,
      actorName: actor,
      incident: incident._id,
      service: incident.service,
      metadata: {
        from: previousStatus,
        to: status,
        resolutionTimeMinutes: incident.resolutionTimeMinutes,
      },
    });
  }

  const populated = await populateIncidentQuery(Incident.findById(incident._id)).lean();

  res.status(200).json({
    success: true,
    message: `Incident status updated to ${status}.`,
    data: populated,
  });
});

const assignIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }

  const { assignedTo, actorName } = req.body;
  const actor = actorName || 'Workspace Operator';
  let engineer = null;

  if (assignedTo) {
    engineer = await User.findById(assignedTo);
    if (!engineer) {
      throw new ApiError(404, 'Selected engineer does not exist.');
    }
    incident.assignedTo = engineer._id;
  } else {
    incident.assignedTo = null;
  }

  await incident.save();

  await ActivityLog.create({
    action: 'incident_assigned',
    message: engineer
      ? `${incident.incidentKey} assigned to ${engineer.name} (${engineer.role}).`
      : `${incident.incidentKey} was unassigned.`,
    actorName: actor,
    incident: incident._id,
    service: incident.service,
    metadata: {
      assignedToId: engineer ? engineer._id : null,
      assignedToName: engineer ? engineer.name : null,
    },
  });

  const populated = await populateIncidentQuery(Incident.findById(incident._id)).lean();

  res.status(200).json({
    success: true,
    message: engineer ? `Incident assigned to ${engineer.name}.` : 'Incident unassigned.',
    data: populated,
  });
});

const addIncidentUpdate = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }

  const { message, actorName } = req.body;
  const actor = actorName || 'On-Call Engineer';

  const log = await ActivityLog.create({
    action: 'investigation_update',
    message,
    actorName: actor,
    incident: incident._id,
    service: incident.service,
    metadata: { statusAtTime: incident.status },
  });

  // Touch updatedAt on the incident
  incident.updatedAt = new Date();
  await incident.save();

  res.status(201).json({
    success: true,
    message: 'Investigation update posted.',
    data: log,
  });
});

const deleteIncident = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    throw new ApiError(404, 'Incident not found.');
  }

  await ActivityLog.deleteMany({ incident: incident._id });
  await incident.deleteOne();

  res.status(200).json({
    success: true,
    message: `Incident ${incident.incidentKey} deleted successfully.`,
  });
});

module.exports = {
  createIncident,
  getIncidents,
  getIncidentById,
  updateIncident,
  updateIncidentStatus,
  assignIncident,
  addIncidentUpdate,
  deleteIncident,
};
