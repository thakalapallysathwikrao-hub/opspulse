const { body } = require('express-validator');
const { SERVICE_ENVIRONMENTS, SERVICE_STATUSES } = require('../models/Service');

const createServiceValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Service name is required.')
    .isLength({ min: 2, max: 100 })
    .withMessage('Service name must be between 2 and 100 characters.'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Service description is required.')
    .isLength({ min: 5, max: 500 })
    .withMessage('Description must be between 5 and 500 characters.'),
  body('environment')
    .notEmpty()
    .withMessage('Environment is required.')
    .isIn(SERVICE_ENVIRONMENTS)
    .withMessage(`Environment must be one of: ${SERVICE_ENVIRONMENTS.join(', ')}.`),
  body('status')
    .optional()
    .isIn(SERVICE_STATUSES)
    .withMessage(`Status must be one of: ${SERVICE_STATUSES.join(', ')}.`),
  body('ownerTeam')
    .trim()
    .notEmpty()
    .withMessage('Owner/team is required.')
    .isLength({ max: 100 })
    .withMessage('Owner/team cannot exceed 100 characters.'),
  body('repositoryUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Repository URL must be a valid http/https URL.'),
];

const updateServiceValidator = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Service name must be between 2 and 100 characters.'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 5, max: 500 })
    .withMessage('Description must be between 5 and 500 characters.'),
  body('environment')
    .optional()
    .isIn(SERVICE_ENVIRONMENTS)
    .withMessage(`Environment must be one of: ${SERVICE_ENVIRONMENTS.join(', ')}.`),
  body('status')
    .optional()
    .isIn(SERVICE_STATUSES)
    .withMessage(`Status must be one of: ${SERVICE_STATUSES.join(', ')}.`),
  body('ownerTeam')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Owner/team cannot be empty.')
    .isLength({ max: 100 })
    .withMessage('Owner/team cannot exceed 100 characters.'),
  body('repositoryUrl')
    .optional({ values: 'falsy' })
    .trim()
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Repository URL must be a valid http/https URL.'),
];

const updateServiceStatusValidator = [
  body('status')
    .notEmpty()
    .withMessage('Status is required.')
    .isIn(SERVICE_STATUSES)
    .withMessage(`Status must be one of: ${SERVICE_STATUSES.join(', ')}.`),
  body('actorName')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Actor name cannot exceed 100 characters.'),
];

module.exports = {
  createServiceValidator,
  updateServiceValidator,
  updateServiceStatusValidator,
};
