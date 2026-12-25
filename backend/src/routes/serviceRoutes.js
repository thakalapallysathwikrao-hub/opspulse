const express = require('express');
const {
  createService,
  getServices,
  getServiceById,
  updateService,
  updateServiceStatus,
  deleteService,
} = require('../controllers/serviceController');
const {
  createServiceValidator,
  updateServiceValidator,
  updateServiceStatusValidator,
} = require('../validators/serviceValidators');
const validateRequest = require('../middleware/validateRequest');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router
  .route('/')
  .post(createServiceValidator, validateRequest, createService)
  .get(getServices);

router
  .route('/:id')
  .get(validateObjectId('id'), getServiceById)
  .put(validateObjectId('id'), updateServiceValidator, validateRequest, updateService)
  .delete(validateObjectId('id'), deleteService);

router.patch(
  '/:id/status',
  validateObjectId('id'),
  updateServiceStatusValidator,
  validateRequest,
  updateServiceStatus
);

module.exports = router;
