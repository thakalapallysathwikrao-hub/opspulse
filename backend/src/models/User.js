const mongoose = require('mongoose');

const USER_ROLES = ['Engineer', 'SRE', 'DevOps Lead', 'Engineering Manager', 'Admin'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'User name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: 'Role must be one of: ' + USER_ROLES.join(', '),
      },
      default: 'Engineer',
    },
    team: {
      type: String,
      trim: true,
      maxlength: [80, 'Team name cannot exceed 80 characters'],
      default: 'Platform Engineering',
    },
    avatarInitials: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: 3,
    },
    avatarColor: {
      type: String,
      default: '#2563eb',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

userSchema.pre('save', function setInitials()  {
  if (!this.avatarInitials && this.name) {
    const parts = this.name.trim().split(/\s+/);
    this.avatarInitials =
      parts.length >= 2
        ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
        : parts[0].slice(0, 2).toUpperCase();
  }
});

const User = mongoose.model('User', userSchema);

module.exports = User;
module.exports.USER_ROLES = USER_ROLES;
