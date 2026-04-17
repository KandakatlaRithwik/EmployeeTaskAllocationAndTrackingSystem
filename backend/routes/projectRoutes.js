const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Project = require('../models/Project');
const User = require('../models/User');
const Task = require('../models/Task');
const { protect } = require('../middleware/authMiddleware');

// ── Helper: resolve member IDs → MongoDB _id strings ──────────────
// Accepts both employeeId strings (e.g. "MGR001") and MongoDB _id strings
async function resolveMemberIds(idList = []) {
  if (!idList.length) return [];
  const objectIds = idList.filter(id => mongoose.isValidObjectId(id));
  const strIds    = idList.filter(id => !mongoose.isValidObjectId(id));

  const query = [];
  if (objectIds.length) query.push({ _id:        { $in: objectIds } });
  if (strIds.length)    query.push({ employeeId: { $in: strIds    } });

  if (!query.length) return [];
  const users = await User.find({ $or: query });
  return users.map(u => u._id.toString());
}

// ── Create a project (manager only) ──────────────────────────────
router.post('/', protect, async (req, res) => {
  try {
    if (!['manager', 'admin'].includes(req.user.role))
      return res.status(403).json({ message: 'Only managers can create projects' });

    const { name, description, memberEmployeeIds, color } = req.body;
    if (!name) return res.status(400).json({ message: 'Project name is required' });

    const memberIds = await resolveMemberIds(memberEmployeeIds || []);

    const project = await Project.create({
      name,
      description: description || '',
      managerId: req.user.id,          // store manager's MongoDB _id
      memberIds,                        // store member MongoDB _id strings
      color: color || '#4f6ef7',
    });

    res.status(201).json(project);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Get all projects for the logged-in user ───────────────────────
router.get('/', protect, async (req, res) => {
  try {
    let projects;
    if (['manager', 'admin'].includes(req.user.role)) {
      // Show projects where this manager is the creator
      // Support both _id (new) and employeeId (legacy) as managerId
      projects = await Project.find({
        $or: [
          { managerId: req.user.id },
          { managerId: req.user.employeeId },
        ]
      }).sort({ createdAt: -1 });
    } else {
      // Employee sees projects they're a member of (matched by _id)
      projects = await Project.find({ memberIds: req.user.id }).sort({ createdAt: -1 });
    }

    // Attach task counts
    const withCounts = await Promise.all(projects.map(async p => {
      const taskCount = await Task.countDocuments({ projectId: p._id });
      return { ...p.toObject(), taskCount };
    }));

    res.json(withCounts);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Get single project with tasks + members ───────────────────────
router.get('/:id', protect, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    // Access check: manager who owns it, or a member
    const isManager =
      ['manager', 'admin'].includes(req.user.role) &&
      (project.managerId === req.user.id || project.managerId === req.user.employeeId);
    const isMember = project.memberIds.includes(req.user.id) ||
                     project.memberIds.includes(req.user.employeeId);

    if (!isManager && !isMember)
      return res.status(403).json({ message: 'Access denied' });

    const tasks = await Task
      .find({ projectId: project._id })
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    // Get manager info (support both _id and employeeId stored as managerId)
    let manager = null;
    if (mongoose.isValidObjectId(project.managerId)) {
      manager = await User.findById(project.managerId).select('name email');
    } else {
      manager = await User.findOne({ employeeId: project.managerId }).select('name email');
    }

    // Get member info — resolve stored _id strings
    const memberObjectIds = project.memberIds.filter(id => mongoose.isValidObjectId(id));
    const memberEmpIds    = project.memberIds.filter(id => !mongoose.isValidObjectId(id));

    const memberQuery = [];
    if (memberObjectIds.length) memberQuery.push({ _id: { $in: memberObjectIds } });
    if (memberEmpIds.length)    memberQuery.push({ employeeId: { $in: memberEmpIds } });

    const members = memberQuery.length
      ? await User.find({ $or: memberQuery }).select('name email employeeId')
      : [];

    res.json({ ...project.toObject(), tasks, manager, members });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Add members to project ─────────────────────────────────────────
router.post('/:id/members', protect, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    
    const isOwner =
      project.managerId === req.user.id ||
      project.managerId === req.user.employeeId;
    if (!isOwner) return res.status(403).json({ message: 'Only the project manager can add members' });

    const { employeeId } = req.body;
    if (!employeeId) return res.status(400).json({ message: 'Employee ID is required' });

    const resolvedIds = await resolveMemberIds([employeeId]);
    if (!resolvedIds.length) return res.status(404).json({ message: 'User not found' });

    const newMemberId = resolvedIds[0];
    if (project.memberIds.includes(newMemberId)) {
      return res.status(400).json({ message: 'User is already a member of this project' });
    }

    project.memberIds.push(newMemberId);
    await project.save();

    res.json(project);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Update project ─────────────────────────────────────────────────
router.put('/:id', protect, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    const isOwner =
      project.managerId === req.user.id ||
      project.managerId === req.user.employeeId;
    if (!isOwner)
      return res.status(403).json({ message: 'Only the project manager can edit this' });

    const { name, description, memberEmployeeIds, status, color } = req.body;

    if (name)                  project.name        = name;
    if (description !== undefined) project.description = description;
    if (status)                project.status      = status;
    if (color)                 project.color       = color;
    if (memberEmployeeIds)     project.memberIds   = await resolveMemberIds(memberEmployeeIds);

    await project.save();
    res.json(project);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Delete project ─────────────────────────────────────────────────
router.delete('/:id', protect, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });
    const isOwner =
      project.managerId === req.user.id ||
      project.managerId === req.user.employeeId;
    if (!isOwner)
      return res.status(403).json({ message: 'Only the project manager can delete this' });

    await Project.deleteOne({ _id: project._id });
    await Task.deleteMany({ projectId: project._id });

    res.json({ message: 'Project deleted' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
