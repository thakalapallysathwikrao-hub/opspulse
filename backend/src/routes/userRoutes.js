const express = require('express');
const { getUsers, createUser, updateUser, deleteUser } = require('../controllers/userController');
const { createUserValidator, updateUserValidator } = require('../validators/userValidators');
const validateRequest = require('../middleware/validateRequest');
const validateObjectId = require('../middleware/validateObjectId');

const router = express.Router();

router.route('/').get(getUsers).post(createUserValidator, validateRequest, createUser);
router
  .route('/:id')
  .put(validateObjectId('id'), updateUserValidator, validateRequest, updateUser)
  .delete(validateObjectId('id'), deleteUser);

module.exports = router;
