const mongoose = require('mongoose');

const SERVICE_ENVIRONMENTS = ['Development', 'Staging', 'Production'];
const SERVICE_STATUSES = ['Operational', 'Degraded', 'Down'];

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      unique: true,
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [100, 'Service name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Service description is required'],
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    environment: {
      type: String,
      required: [true, 'Environment is required'],
      enum: {
        values: SERVICE_ENVIRONMENTS,
        message: 'Environment must be one of: ' + SERVICE_ENVIRONMENTS.join(', '),
      },
      default: 'Production',
    },
    status: {
      type: String,
      enum: {
        values: SERVICE_STATUSES,
        message: 'Status must be one of: ' + SERVICE_STATUSES.join(', '),
      },
      default: 'Operational',
    },
    ownerTeam: {
      type: String,
      required: [true, 'Owner/team is required'],
      trim: true,
      maxlength: [100, 'Owner/team cannot exceed 100 characters'],
    },
    repositoryUrl: {
      type: String,
      trim: true,
      maxlength: [300, 'Repository URL cannot exceed 300 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

serviceSchema.index({ environment: 1, status: 1 });

const Service = mongoose.model('Service', serviceSchema);

module.exports = Service;
module.exports.SERVICE_ENVIRONMENTS = SERVICE_ENVIRONMENTS;
module.exports.SERVICE_STATUSES = SERVICE_STATUSES;
