const mongoose = require('mongoose');

const DEPLOYMENT_ENVIRONMENTS = ['Development', 'Staging', 'Production'];
const DEPLOYMENT_STATUSES = ['In Progress', 'Success', 'Failed'];

const deploymentSchema = new mongoose.Schema(
  {
    deploymentKey: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Application/service is required'],
    },
    version: {
      type: String,
      required: [true, 'Version number is required'],
      trim: true,
      maxlength: [50, 'Version cannot exceed 50 characters'],
    },
    environment: {
      type: String,
      required: [true, 'Environment is required'],
      enum: {
        values: DEPLOYMENT_ENVIRONMENTS,
        message: 'Environment must be one of: ' + DEPLOYMENT_ENVIRONMENTS.join(', '),
      },
      default: 'Staging',
    },
    status: {
      type: String,
      enum: {
        values: DEPLOYMENT_STATUSES,
        message: 'Status must be one of: ' + DEPLOYMENT_STATUSES.join(', '),
      },
      default: 'Success',
    },
    deployedAt: {
      type: Date,
      default: Date.now,
    },
    deployedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    deployedByName: {
      type: String,
      required: [true, 'Deployed by is required'],
      trim: true,
      maxlength: [100, 'Deployed by cannot exceed 100 characters'],
    },
    releaseNotes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Release notes cannot exceed 2000 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

deploymentSchema.index({ environment: 1, status: 1 });
deploymentSchema.index({ service: 1, deployedAt: -1 });
deploymentSchema.index({ deployedAt: -1 });

const Deployment = mongoose.model('Deployment', deploymentSchema);

module.exports = Deployment;
module.exports.DEPLOYMENT_ENVIRONMENTS = DEPLOYMENT_ENVIRONMENTS;
module.exports.DEPLOYMENT_STATUSES = DEPLOYMENT_STATUSES;
