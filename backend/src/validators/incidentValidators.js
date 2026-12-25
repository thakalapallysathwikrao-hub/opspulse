const { body } = require('express-validator');
const mongoose = require('mongoose');
const { INCIDENT_SEVERITIES, INCIDENT_STATUSES } = require('../models/Incident');

const isValidObjectId = (val) => mongoose.Types.ObjectId.isValid(val);

const createIncidentValidator = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Incident title is required.')
    .isLength({ min: 3, max: 150 })
    .withMessage('Title must be between 3 and 150 characters.'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Incident description is required.')
    .isLength({ min: 5, max: 2000 })
    .withMessage('Description must be between 5 and 2000 characters.'),
  body('service')
    .notEmpty()
    .withMessage('Related service is required.')
    .custom((val) => isValidObjectId(val))
    .withMessage('Related service must be a valid MongoDB ID.'),
  body('severity')
    .notEmpty()
    .withMessage('Severity is required.')
    .isIn(INCIDENT_SEVERITIES)
    .withMessage(`Severity must be one of: ${INCIDENT_SEVERITIES.join(', ')}.`),
  body('status')
    .optional()
    .isIn(INCIDENT_STATUSES)
    .withMessage(`Status must be one of: ${INCIDENT_STATUSES.join(', ')}.`),
  body('assignedTo')
    .optional({ values: 'falsy' })
    .custom((val) => isValidObjectId(val))
    .withMessage('Assigned engineer must be a valid MongoDB ID.'),
  body('reportedAt')
    .optional()
    .isISO8601()
    .withMessage('Reported date must be a valid ISO date.'),
  body('resolutionNotes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Resolution notes cannot exceed 2000 characters.'),
  body('actorName')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Actor name cannot exceed 100 characters.'),
];

const updateIncidentValidator = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 150 })
    .withMessage('Title must be between 3 and 150 characters.'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 5, max: 2000 })
    .withMessage('Description must be between 5 and 2000 characters.'),
  body('service')
    .optional()
    .custom((val) => isValidObjectId(val))
    .withMessage('Related service must be a valid MongoDB ID.'),
  body('severity')
    .optional()
    .isIn(INCIDENT_SEVERITIES)
    .withMessage(`Severity must be one of: ${INCIDENT_SEVERITIES.join(', ')}.`),
  body('status')
    .optional()
    .isIn(INCIDENT_STATUSES)
    .withMessage(`Status must be one of: ${INCIDENT_STATUSES.join(', ')}.`),
  body('assignedTo')
    .optional({ nullable: true, checkFalsy: true })
    .custom((val) => val === null || val === '' || isValidObjectId(val))
    .withMessage('Assigned engineer must be a valid MongoDB ID.'),
  body('resolutionNotes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Resolution notes cannot exceed 2000 characters.'),
  body('actorName')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Actor name cannot exceed 100 characters.'),
];

const updateIncidentStatusValidator = [
  body('status')
    .notEmpty()
    .withMessage('Status is required.')
    .isIn(INCIDENT_STATUSES)
    .withMessage(`Status must be one of: ${INCIDENT_STATUSES.join(', ')}.`),
  body('resolutionNotes')
    .optional()
    .trim()
    .isLength({ max: 2000 })
    .withMessage('Resolution notes cannot exceed 2000 characters.'),
  body('note')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Update note cannot exceed 1000 characters.'),
  body('actorName')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Actor name cannot exceed 100 characters.'),
];

const assignIncidentValidator = [
  body('assignedTo')
    .optional({ nullable: true })
    .custom((val) => val === null || val === '' || isValidObjectId(val))
    .withMessage('Assigned engineer must be a valid MongoDB ID or null to unassign.'),
  body('actorName')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Actor name cannot exceed 100 characters.'),
];

const addIncidentUpdateValidator = [
  body('message')
    .trim()
    .notEmpty()
    .withMessage('Investigation update message is required.')
    .isLength({ min: 3, max: 2000 })
    .withMessage('Update message must be between 3 and 2000 characters.'),
  body('actorName')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Actor name cannot exceed 100 characters.'),
];

module.exports = {
  createIncidentValidator,
  updateIncidentValidator,
  updateIncidentStatusValidator,
  assignIncidentValidator,
  addIncidentUpdateValidator,
};
