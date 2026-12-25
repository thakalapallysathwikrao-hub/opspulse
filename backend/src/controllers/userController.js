const User = require('../models/User');
const Incident = require('../models/Incident');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');

const AVATAR_COLORS = ['#2563eb', '#0891b2', '#7c3aed', '#059669', '#d97706', '#dc2626', '#4f46e5'];

const getUsers = asyncHandler(async (req, res) => {
  const { search, role } = req.query;
  const filter = {};

  if (role) {
    filter.role = role;
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: regex }, { email: regex }, { team: regex }];
  }

  const users = await User.find(filter).sort({ name: 1 }).lean();

  // Attach active incident counts per engineer
  const activeCounts = await Incident.aggregate([
    { $match: { assignedTo: { $ne: null }, status: { $ne: 'Resolved' } } },
    { $group: { _id: '$assignedTo', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(activeCounts.map((item) => [String(item._id), item.count]));

  const data = users.map((u) => ({
    ...u,
    activeIncidentCount: countMap.get(String(u._id)) || 0,
  }));

  res.status(200).json({
    success: true,
    count: data.length,
    data,
  });
});

const createUser = asyncHandler(async (req, res) => {
  const { name, email, role, team, avatarColor } = req.body;

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, `A team member with email "${email}" already exists.`);
  }

  const color = avatarColor || AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const user = await User.create({
    name,
    email,
    role: role || 'Engineer',
    team: team || 'Platform Engineering',
    avatarColor: color,
  });

  res.status(201).json({
    success: true,
    message: 'Team member added successfully.',
    data: user,
  });
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new ApiError(404, 'Team member not found.');
  }

  const allowedFields = ['name', 'email', 'role', 'team', 'isActive', 'avatarColor'];
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      user[field] = req.body[field];
    }
  }

  if (req.body.name) {
    const parts = req.body.name.trim().split(/\s+/);
    user.avatarInitials =
      parts.length >= 2
        ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
        : parts[0].slice(0, 2).toUpperCase();
  }

  await user.save();

  res.status(200).json({
    success: true,
    message: 'Team member updated successfully.',
    data: user,
  });
});

const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new ApiError(404, 'Team member not found.');
  }

  // Unassign any incidents linked to this user before deletion
  await Incident.updateMany({ assignedTo: user._id }, { $set: { assignedTo: null } });
  await user.deleteOne();

  res.status(200).json({
    success: true,
    message: 'Team member removed successfully.',
  });
});

module.exports = { getUsers, createUser, updateUser, deleteUser };
