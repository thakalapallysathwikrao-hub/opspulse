const { body } = require('express-validator');
const { USER_ROLES } = require('../models/User');

const createUserValidator = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required.')
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters.'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required.')
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail(),
  body('role')
    .optional()
    .isIn(USER_ROLES)
    .withMessage(`Role must be one of: ${USER_ROLES.join(', ')}.`),
  body('team')
    .optional()
    .trim()
    .isLength({ max: 80 })
    .withMessage('Team name cannot exceed 80 characters.'),
  body('avatarColor')
    .optional()
    .trim()
    .matches(/^#[0-9a-fA-F]{6}$/)
    .withMessage('Avatar color must be a valid hex color (e.g. #2563eb).'),
];

const updateUserValidator = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Name must be between 2 and 80 characters.'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address.')
    .normalizeEmail(),
  body('role')
    .optional()
    .isIn(USER_ROLES)
    .withMessage(`Role must be one of: ${USER_ROLES.join(', ')}.`),
  body('team')
    .optional()
    .trim()
    .isLength({ max: 80 })
    .withMessage('Team name cannot exceed 80 characters.'),
  body('isActive')
    .optional()
    .isBoolean()
    .withMessage('isActive must be a boolean.'),
];

module.exports = { createUserValidator, updateUserValidator };
