const ActivityLog = require('../models/ActivityLog');
const asyncHandler = require('../utils/asyncHandler');

const getRecentActivity = asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 15, 1), 50);

  const logs = await ActivityLog.find({})
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('incident', 'incidentKey title severity status')
    .populate('service', 'name status environment')
    .populate('deployment', 'deploymentKey version environment status')
    .lean();

  res.status(200).json({
    success: true,
    count: logs.length,
    data: logs,
  });
});

module.exports = { getRecentActivity };
