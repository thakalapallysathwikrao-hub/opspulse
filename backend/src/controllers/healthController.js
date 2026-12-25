const { getDBStatus } = require('../config/db');
const Service = require('../models/Service');
const Incident = require('../models/Incident');
const Deployment = require('../models/Deployment');

const getHealth = async (req, res) => {
  const db = getDBStatus();
  const isHealthy = db.readyState === 1;

  let counts = null;
  if (isHealthy) {
    try {
      const [services, incidents, deployments] = await Promise.all([
        Service.countDocuments(),
        Incident.countDocuments(),
        Deployment.countDocuments(),
      ]);
      counts = { services, incidents, deployments };
    } catch {
      counts = null;
    }
  }

  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    service: 'OpsPulse API',
    status: isHealthy ? 'healthy' : 'degraded',
    environment: process.env.NODE_ENV || 'development',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
    database: db,
    ...(counts ? { collections: counts } : {}),
  });
};

module.exports = { getHealth };
