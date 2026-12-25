const { body } = require('express-validator');
const mongoose = require('mongoose');
const { DEPLOYMENT_ENVIRONMENTS, DEPLOYMENT_STATUSES } = require('../models/Deployment');

const isValidObjectId = (val) => mongoose.Types.ObjectId.isValid(val);

const createDeploymentValidator = [
  body('service')
    .notEmpty()
    .withMessage('Application/service is required.')
    .custom((val) => isValidObjectId(val))
    .withMessage('Service must be a valid MongoDB ID.'),
  body('version')
    .trim()
    .notEmpty()
    .withMessage('Version number is required.')
    .isLength({ min: 1, max: 50 })
    .withMessage('Version must be between 1 and 50 characters.'),
  body('environment')
    .notEmpty()
    .withMessage('Environment is required.')
    .isIn(DEPLOYMENT_ENVIRONMENTS)
    .withMessage(`Environment must be one of: ${DEPLOYMENT_ENVIRONMENTS.join(', ')}.`),
  body('status')
    .notEmpty()
    .withMessage('Deployment status is required.')
    .isIn(DEPLOYMENT_STATUSES)
    .withMessage(`Status must be one of: ${DEPLOYMENT_STATUSES.join(', ')}.`),
  body('deployedAt')
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage('Deployment date must be a valid ISO date.'),
  body('deployedBy')
    .optional({ values: 'falsy' })
    .custom((val) => isValidObjectId(val))
    .withMessage('Deployed by user must be a valid MongoDB ID.'),
  body('deployedByName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Deployed by name must be between 2 and 100 characters.'),
  body('releaseNotes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Release notes cannot exceed 2000 characters.'),
  body().custom((bodyValue) => {
    if (!bodyValue.deployedBy && (!bodyValue.deployedByName || !String(bodyValue.deployedByName).trim())) {
      throw new Error('Either a team member (deployedBy) or deployer name (deployedByName) is required.');
    }
    return true;
  }),
];

const updateDeploymentStatusValidator = [
  body('status')
    .notEmpty()
    .withMessage('Deployment status is required.')
    .isIn(DEPLOYMENT_STATUSES)
    .withMessage(`Status must be one of: ${DEPLOYMENT_STATUSES.join(', ')}.`),
  body('releaseNotes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Release notes cannot exceed 2000 characters.'),
  body('actorName')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Actor name cannot exceed 100 characters.'),
];

module.exports = {
  createDeploymentValidator,
  updateDeploymentStatusValidator,
};
