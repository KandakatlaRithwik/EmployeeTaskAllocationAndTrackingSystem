const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const User = require('../models/User');
const bcrypt = require('bcryptjs');

const router = express.Router();

// GET /users  — Manager: list direct-report employees
router.get('/', protect, async (req, res) => {
  try {
    let users;
    if (req.user.role === 'admin' || req.user.role === 'manager') {
      if (!req.user.employeeId) {
        users = [];
      } else {
        users = await User.find({ 
          role: 'employee',
          managerId: req.user.employeeId 
        }).select('-password');
      }
    } else {
      return res.status(403).json({ message: 'Not authorized as admin or manager' });
    }
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /users/me  — return own profile
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /users/:id  — update own profile (name, email, department, password)
router.put('/:id', protect, async (req, res) => {
  try {
    // Only allow users to update themselves (unless admin)
    if (req.user._id.toString() !== req.params.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only update your own profile' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const { name, email, department, currentPassword, newPassword, avatar } = req.body;

    // If changing password, verify current password first
    if (newPassword) {
      if (!currentPassword) return res.status(400).json({ message: 'Current password is required to set a new one' });
      const match = await bcrypt.compare(currentPassword, user.password);
      if (!match) return res.status(400).json({ message: 'Current password is incorrect' });
      if (newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
      user.password = await bcrypt.hash(newPassword, 10);
    }

    if (name)       user.name       = name.trim();
    if (email)      user.email      = email.trim().toLowerCase();
    if (department !== undefined) user.department = department;
    if (avatar !== undefined)    user.avatar     = avatar;

    await user.save();

    const updated = await User.findById(user._id).select('-password');
    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;

