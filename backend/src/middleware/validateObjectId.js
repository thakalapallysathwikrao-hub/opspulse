const mongoose = require('mongoose');
const ApiError = require('../utils/apiError');

const validateObjectId = (paramName = 'id') => (req, res, next) => {
  const value = req.params[paramName];
  if (!mongoose.Types.ObjectId.isValid(value)) {
    return next(new ApiError(400, `Invalid identifier format for parameter "${paramName}".`));
  }
  return next();
};

module.exports = validateObjectId;
