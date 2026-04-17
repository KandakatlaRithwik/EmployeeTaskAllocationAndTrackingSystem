const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const Task = require('../models/Task');
const User = require('../models/User');

const router = express.Router();

// Get all tasks
router.get('/', protect, async (req, res) => {
  try {
    let tasks;
    if (req.user.role === 'admin' || req.user.role === 'manager') {
      // Get employees that belong to this manager
      if (req.user.employeeId) {
        const employees = await User.find({ 
          managerId: req.user.employeeId, 
          role: 'employee' 
        });
        const employeeDbIds = employees.map(emp => emp._id.toString());
        const employeeEmpIds = employees.map(emp => emp.employeeId).filter(Boolean);

        // Tasks created by this manager OR assigned to their employees
        tasks = await Task.find({
          $or: [
            { createdBy: req.user.id },
            { assigneeId: { $in: [...employeeDbIds, ...employeeEmpIds] } }
          ]
        }).populate('createdBy', 'name email');
      } else {
        // Manager without an employeeId: just show tasks they created
        tasks = await Task.find({ createdBy: req.user.id }).populate('createdBy', 'name email');
      }
    } else {
      // Employee: only see their own assigned tasks
      tasks = await Task.find({
        $or: [
          { assigneeId: req.user.id },
          { assigneeId: req.user.employeeId }
        ]
      }).populate('createdBy', 'name email');
    }
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single task
router.get('/:id', protect, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id).populate('createdBy', 'name email');
    if (task) {
      res.json(task);
    } else {
      res.status(404).json({ message: 'Task not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create task
router.post('/', protect, async (req, res) => {
  try {
    const { title, desc, status, priority, due, estimatedHours, tags, assigneeId, assigneeName, projectId, files } = req.body;
    const task = new Task({
      title, desc, status, priority, due, estimatedHours, tags, assigneeId,
      assigneeName: assigneeName || '',
      projectId: projectId || null,
      files: files || [],
      createdBy: req.user.id
    });
    const createdTask = await task.save();
    res.status(201).json(createdTask);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update task (PUT — full update)
router.put('/:id', protect, async (req, res) => {
  try {
    const { status, progress, priority, due, tags, assigneeId, desc, title, files } = req.body;
    const task = await Task.findById(req.params.id);

    if (task) {
      if (status && status !== task.status && req.user.role !== 'employee') {
        return res.status(403).json({ message: 'Only employees can change task status.' });
      }
      if (status === 'Done' && req.user.role === 'employee' && (!files || files.length === 0) && (!task.files || task.files.length === 0)) {
        return res.status(400).json({ message: 'Upload a file before marking this task as Done.' });
      }
      if (title !== undefined) task.title = title;
      if (desc !== undefined) task.desc = desc;
      if (status) task.status = status;
      if (progress !== undefined) task.progress = progress;
      if (priority) task.priority = priority;
      if (due) task.due = due;
      if (tags) task.tags = tags;
      if (assigneeId) task.assigneeId = assigneeId;
      if (files) task.files = files;

      const updatedTask = await task.save();
      res.json(updatedTask);
    } else {
      res.status(404).json({ message: 'Task not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PATCH: status-only update (used by employee dashboard)
router.patch('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    const task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ message: 'Task not found' });
    if (req.user.role !== 'employee') {
      return res.status(403).json({ message: 'Only employees can update task status.' });
    }
    if (status === 'Done' && (!task.files || task.files.length === 0)) {
      return res.status(400).json({ message: 'Upload a file before marking this task as Done.' });
    }

    task.status = status;
    if (status === 'Done') task.progress = 100;
    else if (status === 'In Progress' && task.progress === 0) task.progress = 10;

    const updatedTask = await task.save();
    res.json(updatedTask);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete task
router.delete('/:id', protect, async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (task) {
      await Task.deleteOne({ _id: task._id });
      res.json({ message: 'Task removed' });
    } else {
      res.status(404).json({ message: 'Task not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;