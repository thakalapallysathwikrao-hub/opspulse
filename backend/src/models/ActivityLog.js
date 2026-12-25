const mongoose = require('mongoose');

const ACTIVITY_ACTIONS = [
  'incident_created',
  'incident_updated',
  'status_changed',
  'incident_assigned',
  'investigation_update',
  'incident_resolved',
  'incident_deleted',
  'service_created',
  'service_updated',
  'service_status_changed',
  'service_deleted',
  'deployment_recorded',
  'deployment_updated',
];

const activityLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: ACTIVITY_ACTIONS,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: [2000, 'Activity message cannot exceed 2000 characters'],
    },
    actorName: {
      type: String,
      trim: true,
      default: 'System',
      maxlength: [100, 'Actor name cannot exceed 100 characters'],
    },
    incident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Incident',
      default: null,
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    deployment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deployment',
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

activityLogSchema.index({ incident: 1, createdAt: -1 });
activityLogSchema.index({ createdAt: -1 });

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);

module.exports = ActivityLog;
module.exports.ACTIVITY_ACTIONS = ACTIVITY_ACTIONS;
