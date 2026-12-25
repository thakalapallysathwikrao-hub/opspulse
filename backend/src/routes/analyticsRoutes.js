const express = require('express');
const {
  getOverview,
  getIncidentAnalytics,
  getDeploymentAnalytics,
} = require('../controllers/analyticsController');

const router = express.Router();

router.get('/overview', getOverview);
router.get('/incidents', getIncidentAnalytics);
router.get('/deployments', getDeploymentAnalytics);

module.exports = router;
