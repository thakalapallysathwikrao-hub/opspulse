const express = require('express');
const {
  createIncident,
  getIncidents,
  getIncidentById,
  updateIncident,
  updateIncidentStatus,
  assignIncident,
  addIncidentUpdate,
  deleteIncident,
} = require('../controllers/incidentController');
const {
  createIncidentValidator,
  updateIncidentValidator,
  updateIncidentStatusValidator,
  assignIncidentValidator,
  addIncidentUpdateValidator,
} = require('../validators/incidentValidators');
const validateRequest = require('../middleware/validateRequest');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router
  .route('/')
  .post(createIncidentValidator, validateRequest, createIncident)
  .get(getIncidents);

router
  .route('/:id')
  .get(validateObjectId('id'), getIncidentById)
  .put(validateObjectId('id'), updateIncidentValidator, validateRequest, updateIncident)
  .delete(validateObjectId('id'), deleteIncident);

router.patch(
  '/:id/status',
  validateObjectId('id'),
  updateIncidentStatusValidator,
  validateRequest,
  updateIncidentStatus
);

router.patch(
  '/:id/assign',
  validateObjectId('id'),
  assignIncidentValidator,
  validateRequest,
  assignIncident
);

router.post(
  '/:id/updates',
  validateObjectId('id'),
  addIncidentUpdateValidator,
  validateRequest,
  addIncidentUpdate
);

module.exports = router;
