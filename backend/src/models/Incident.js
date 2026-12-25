const mongoose = require('mongoose');

const INCIDENT_SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const INCIDENT_STATUSES = ['Open', 'Investigating', 'Resolved'];

const incidentSchema = new mongoose.Schema(
  {
    incidentKey: {
      type: String,
      unique: true,
      trim: true,
      uppercase: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: [5, 'Description must be at least 5 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Related service is required'],
    },
    severity: {
      type: String,
      required: [true, 'Severity is required'],
      enum: {
        values: INCIDENT_SEVERITIES,
        message: 'Severity must be one of: ' + INCIDENT_SEVERITIES.join(', '),
      },
      default: 'Medium',
    },
    status: {
      type: String,
      enum: {
        values: INCIDENT_STATUSES,
        message: 'Status must be one of: ' + INCIDENT_STATUSES.join(', '),
      },
      default: 'Open',
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reportedAt: {
      type: Date,
      default: Date.now,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    resolutionTimeMinutes: {
      type: Number,
      default: null,
      min: 0,
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: [2000, 'Resolution notes cannot exceed 2000 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

incidentSchema.index({ status: 1, severity: 1 });
incidentSchema.index({ service: 1, reportedAt: -1 });
incidentSchema.index({ reportedAt: -1 });

incidentSchema.pre('save', function calculateResolutionTime()  {
  if (this.status === 'Resolved') {
    if (!this.resolvedAt) {
      this.resolvedAt = new Date();
    }
    const diffMs = new Date(this.resolvedAt).getTime() - new Date(this.reportedAt).getTime();
    this.resolutionTimeMinutes = Math.max(0, Math.round(diffMs / 60000));
  } else {
    this.resolvedAt = null;
    this.resolutionTimeMinutes = null;
  }
  
});

const Incident = mongoose.model('Incident', incidentSchema);

module.exports = Incident;
module.exports.INCIDENT_SEVERITIES = INCIDENT_SEVERITIES;
module.exports.INCIDENT_STATUSES = INCIDENT_STATUSES;
