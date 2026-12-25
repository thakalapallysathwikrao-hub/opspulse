const express = require('express');
const { getRecentActivity } = require('../controllers/activityController');

const router = express.Router();

router.get('/', getRecentActivity);

module.exports = router;
