const Service = require('../models/Service');
const Incident = require('../models/Incident');
const Deployment = require('../models/Deployment');
const ActivityLog = require('../models/ActivityLog');
const asyncHandler = require('../utils/asyncHandler');

const SEVERITY_ORDER = ['Critical', 'High', 'Medium', 'Low'];
const STATUS_ORDER = ['Open', 'Investigating', 'Resolved'];
const ENV_ORDER = ['Development', 'Staging', 'Production'];

/**
 * Helper to generate contiguous YYYY-MM-DD labels for the trailing N days.
 */
const getTrailingDates = (days = 14) => {
  const dates = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    dates.push(iso);
  }
  return dates;
};

const getOverview = asyncHandler(async (req, res) => {
  const [
    incidentStatsAgg,
    deploymentStatsAgg,
    serviceStatsAgg,
    services,
    recentIncidents,
    recentDeployments,
    recentActivity,
    avgResolutionAgg,
  ] = await Promise.all([
    Incident.aggregate([
      {
        $group: {
          _id: null,
          totalIncidents: { $sum: 1 },
          openIncidents: { $sum: { $cond: [{ $eq: ['$status', 'Open'] }, 1, 0] } },
          investigatingIncidents: {
            $sum: { $cond: [{ $eq: ['$status', 'Investigating'] }, 1, 0] },
          },
          resolvedIncidents: { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
          criticalActiveIncidents: {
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
    ]),
    Deployment.aggregate([
      {
        $group: {
          _id: null,
          totalDeployments: { $sum: 1 },
          successfulDeployments: { $sum: { $cond: [{ $eq: ['$status', 'Success'] }, 1, 0] } },
          failedDeployments: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          inProgressDeployments: {
            $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
          },
        },
      },
    ]),
    Service.aggregate([
      {
        $group: {
          _id: null,
          totalServices: { $sum: 1 },
          operational: { $sum: { $cond: [{ $eq: ['$status', 'Operational'] }, 1, 0] } },
          degraded: { $sum: { $cond: [{ $eq: ['$status', 'Degraded'] }, 1, 0] } },
          down: { $sum: { $cond: [{ $eq: ['$status', 'Down'] }, 1, 0] } },
        },
      },
    ]),
    Service.find({}).sort({ status: -1, name: 1 }).lean(),
    Incident.find({})
      .sort({ reportedAt: -1, createdAt: -1 })
      .limit(6)
      .populate('service', 'name environment status')
      .populate('assignedTo', 'name avatarInitials avatarColor')
      .lean(),
    Deployment.find({})
      .sort({ deployedAt: -1, createdAt: -1 })
      .limit(6)
      .populate('service', 'name environment status')
      .populate('deployedBy', 'name avatarInitials avatarColor')
      .lean(),
    ActivityLog.find({})
      .sort({ createdAt: -1 })
      .limit(8)
      .populate('incident', 'incidentKey title')
      .populate('service', 'name')
      .lean(),
    Incident.aggregate([
      { $match: { status: 'Resolved', resolutionTimeMinutes: { $ne: null } } },
      { $group: { _id: null, avgMinutes: { $avg: '$resolutionTimeMinutes' } } },
    ]),
  ]);

  const incStats = incidentStatsAgg[0] || {
    totalIncidents: 0,
    openIncidents: 0,
    investigatingIncidents: 0,
    resolvedIncidents: 0,
    criticalActiveIncidents: 0,
  };
  const depStats = deploymentStatsAgg[0] || {
    totalDeployments: 0,
    successfulDeployments: 0,
    failedDeployments: 0,
    inProgressDeployments: 0,
  };
  const svcStats = serviceStatsAgg[0] || {
    totalServices: 0,
    operational: 0,
    degraded: 0,
    down: 0,
  };

  const completedDeployments = depStats.successfulDeployments + depStats.failedDeployments;
  const deploymentSuccessPercentage =
    completedDeployments > 0
      ? Math.round((depStats.successfulDeployments / completedDeployments) * 1000) / 10
      : 0;

  const activeIncidentCountByService = await Incident.aggregate([
    { $match: { status: { $ne: 'Resolved' } } },
    { $group: { _id: '$service', count: { $sum: 1 } } },
  ]);
  const svcIncidentMap = new Map(
    activeIncidentCountByService.map((item) => [String(item._id), item.count])
  );

  const serviceHealthOverview = services.map((s) => ({
    _id: s._id,
    name: s.name,
    environment: s.environment,
    status: s.status,
    ownerTeam: s.ownerTeam,
    activeIncidents: svcIncidentMap.get(String(s._id)) || 0,
  }));

  res.status(200).json({
    success: true,
    data: {
      incidents: {
        total: incStats.totalIncidents,
        open: incStats.openIncidents,
        investigating: incStats.investigatingIncidents,
        resolved: incStats.resolvedIncidents,
        criticalActive: incStats.criticalActiveIncidents,
        averageResolutionTimeMinutes: avgResolutionAgg[0]
          ? Math.round(avgResolutionAgg[0].avgMinutes)
          : 0,
      },
      deployments: {
        total: depStats.totalDeployments,
        successful: depStats.successfulDeployments,
        failed: depStats.failedDeployments,
        inProgress: depStats.inProgressDeployments,
        successPercentage: deploymentSuccessPercentage,
      },
      services: {
        total: svcStats.totalServices,
        operational: svcStats.operational,
        degraded: svcStats.degraded,
        down: svcStats.down,
        healthOverview: serviceHealthOverview,
      },
      recentIncidents,
      recentDeployments,
      recentActivity,
    },
  });
});

const getIncidentAnalytics = asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 14, 7), 90);
  const startDate = new Date();
  startDate.setHours(0, 0, 0, 0);
  startDate.setDate(startDate.getDate() - (days - 1));

  const [
    totalIncidents,
    bySeverityAgg,
    byStatusAgg,
    trendAgg,
    resolutionSummaryAgg,
    resolutionBySeverityAgg,
    topAffectedServicesAgg,
  ] = await Promise.all([
    Incident.countDocuments(),
    Incident.aggregate([{ $group: { _id: '$severity', count: { $sum: 1 } } }]),
    Incident.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Incident.aggregate([
      { $match: { reportedAt: { $gte: startDate } } },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$reportedAt' },
          },
          total: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] } },
          criticalOrHigh: {
            $sum: { $cond: [{ $in: ['$severity', ['Critical', 'High']] }, 1, 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Incident.aggregate([
      { $match: { status: 'Resolved', resolutionTimeMinutes: { $ne: null } } },
      {
        $group: {
          _id: null,
          resolvedCount: { $sum: 1 },
          avgMinutes: { $avg: '$resolutionTimeMinutes' },
          minMinutes: { $min: '$resolutionTimeMinutes' },
          maxMinutes: { $max: '$resolutionTimeMinutes' },
        },
      },
    ]),
    Incident.aggregate([
      { $match: { status: 'Resolved', resolutionTimeMinutes: { $ne: null } } },
      {
        $group: {
          _id: '$severity',
          avgMinutes: { $avg: '$resolutionTimeMinutes' },
          count: { $sum: 1 },
        },
      },
    ]),
    Incident.aggregate([
      { $group: { _id: '$service', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
      {
        $lookup: {
          from: 'services',
          localField: '_id',
          foreignField: '_id',
          as: 'serviceDoc',
        },
      },
      { $unwind: { path: '$serviceDoc', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          serviceId: '$_id',
          serviceName: { $ifNull: ['$serviceDoc.name', 'Unknown Service'] },
          count: 1,
        },
      },
    ]),
  ]);

  const severityMap = new Map(bySeverityAgg.map((i) => [i._id, i.count]));
  const bySeverity = SEVERITY_ORDER.map((severity) => ({
    severity,
    count: severityMap.get(severity) || 0,
  }));

  const statusMap = new Map(byStatusAgg.map((i) => [i._id, i.count]));
  const byStatus = STATUS_ORDER.map((status) => ({
    status,
    count: statusMap.get(status) || 0,
  }));

  const trendMap = new Map(trendAgg.map((i) => [i._id, i]));
  const trends = getTrailingDates(days).map((dateStr) => {
    const entry = trendMap.get(dateStr);
    const label = new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    return {
      date: dateStr,
      label,
      total: entry?.total || 0,
      resolved: entry?.resolved || 0,
      criticalOrHigh: entry?.criticalOrHigh || 0,
    };
  });

  const resBySevMap = new Map(resolutionBySeverityAgg.map((i) => [i._id, i]));
  const resolutionBySeverity = SEVERITY_ORDER.map((severity) => ({
    severity,
    avgMinutes: resBySevMap.get(severity)
      ? Math.round(resBySevMap.get(severity).avgMinutes)
      : 0,
    count: resBySevMap.get(severity)?.count || 0,
  }));

  const resSummary = resolutionSummaryAgg[0] || null;

  res.status(200).json({
    success: true,
    data: {
      totalIncidents,
      rangeDays: days,
      bySeverity,
      byStatus,
      trends,
      resolutionMetrics: {
        resolvedCount: resSummary?.resolvedCount || 0,
        averageMinutes: resSummary ? Math.round(resSummary.avgMinutes) : 0,
        minMinutes: resSummary ? Math.round(resSummary.minMinutes) : 0,
        maxMinutes: resSummary ? Math.round(resSummary.maxMinutes) : 0,
      },
      resolutionBySeverity,
      topAffectedServices: topAffectedServicesAgg,
    },
  });
});

const getDeploymentAnalytics = asyncHandler(async (req, res) => {
  const days = Math.min(Math.max(parseInt(req.query.days, 10) || 14, 7), 90);
  const startDate = new Date();
  startDate.setHours(0, 0, 0, 0);
  startDate.setDate(startDate.getDate() - (days - 1));

  const [totalDeployments, byStatusAgg, byEnvironmentAgg, trendAgg] = await Promise.all([
    Deployment.countDocuments(),
    Deployment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Deployment.aggregate([
      {
        $group: {
          _id: '$environment',
          total: { $sum: 1 },
          success: { $sum: { $cond: [{ $eq: ['$status', 'Success'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
        },
      },
    ]),
    Deployment.aggregate([
      { $match: { deployedAt: { $gte: startDate } } },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$deployedAt' },
          },
          success: { $sum: { $cond: [{ $eq: ['$status', 'Success'] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$status', 'Failed'] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] } },
          total: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const statusMap = new Map(byStatusAgg.map((i) => [i._id, i.count]));
  const successCount = statusMap.get('Success') || 0;
  const failedCount = statusMap.get('Failed') || 0;
  const inProgressCount = statusMap.get('In Progress') || 0;
  const completedCount = successCount + failedCount;

  const byStatus = [
    { status: 'Success', count: successCount },
    { status: 'Failed', count: failedCount },
    { status: 'In Progress', count: inProgressCount },
  ];

  const envMap = new Map(byEnvironmentAgg.map((i) => [i._id, i]));
  const byEnvironment = ENV_ORDER.map((environment) => {
    const entry = envMap.get(environment);
    const success = entry?.success || 0;
    const failed = entry?.failed || 0;
    const inProgress = entry?.inProgress || 0;
    const total = entry?.total || 0;
    const done = success + failed;
    return {
      environment,
      total,
      success,
      failed,
      inProgress,
      successRate: done > 0 ? Math.round((success / done) * 1000) / 10 : 0,
    };
  });

  const trendMap = new Map(trendAgg.map((i) => [i._id, i]));
  const trends = getTrailingDates(days).map((dateStr) => {
    const entry = trendMap.get(dateStr);
    const label = new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
    return {
      date: dateStr,
      label,
      total: entry?.total || 0,
      success: entry?.success || 0,
      failed: entry?.failed || 0,
      inProgress: entry?.inProgress || 0,
    };
  });

  res.status(200).json({
    success: true,
    data: {
      totalDeployments,
      rangeDays: days,
      summary: {
        success: successCount,
        failed: failedCount,
        inProgress: inProgressCount,
        successRate: completedCount > 0 ? Math.round((successCount / completedCount) * 1000) / 10 : 0,
      },
      byStatus,
      byEnvironment,
      trends,
    },
  });
});

module.exports = {
  getOverview,
  getIncidentAnalytics,
  getDeploymentAnalytics,
};
