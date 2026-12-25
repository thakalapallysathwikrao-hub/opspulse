const express = require('express');
const {
  createDeployment,
  getDeployments,
  getDeploymentById,
  updateDeploymentStatus,
  deleteDeployment,
} = require('../controllers/deploymentController');
const {
  createDeploymentValidator,
  updateDeploymentStatusValidator,
} = require('../validators/deploymentValidators');
const validateRequest = require('../middleware/validateRequest');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router
  .route('/')
  .post(createDeploymentValidator, validateRequest, createDeployment)
  .get(getDeployments);

router
  .route('/:id')
  .get(validateObjectId('id'), getDeploymentById)
  .delete(validateObjectId('id'), deleteDeployment);

router.patch(
  '/:id/status',
  validateObjectId('id'),
  updateDeploymentStatusValidator,
  validateRequest,
  updateDeploymentStatus
);

module.exports = router;
