const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const Project = require('../models/Project');
const User = require('../models/User');
const { protect } = require('../middleware/authMiddleware');

// ── Inbox ────────────────────────────────────────────────────────
router.get('/inbox', protect, async (req, res) => {
  try {
    const messages = await Message.find({
      recipientId: req.user._id,
      deletedByRecipient: false,
    })
      .populate('senderId', 'name email')
      .populate('projectId', 'name')
      .sort({ createdAt: -1 });
    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Sent ─────────────────────────────────────────────────────────
router.get('/sent', protect, async (req, res) => {
  try {
    const messages = await Message.find({
      senderId: req.user._id,
      deletedBySender: false,
    })
      .populate('recipientId', 'name email')
      .populate('projectId', 'name')
      .sort({ createdAt: -1 });
    res.json(messages);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Unread count ─────────────────────────────────────────────────
router.get('/unread-count', protect, async (req, res) => {
  try {
    const count = await Message.countDocuments({
      recipientId: req.user._id,
      read: false,
      deletedByRecipient: false,
    });
    res.json({ count });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Get ALL recipients (Global Messaging) ────────────────
router.get('/recipients', protect, async (req, res) => {
  try {
    // Return all users except the requestor -> everyone can message anyone
    const users = await User.find({ _id: { $ne: req.user._id } }).select('name email employeeId _id');
    res.json(users);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Send message ─────────────────────────────────────────────────
router.post('/', protect, async (req, res) => {
  try {
    const { recipientId, subject, body, projectId } = req.body;
    if (!recipientId || !body) return res.status(400).json({ message: 'Recipient and body required' });

    const msg = await Message.create({
      senderId: req.user._id,
      recipientId,
      subject: subject || '(no subject)',
      body,
      projectId: projectId || null,
    });
    const populated = await msg.populate([
      { path: 'senderId', select: 'name email' },
      { path: 'recipientId', select: 'name email' },
    ]);
    res.status(201).json(populated);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Mark as read ─────────────────────────────────────────────────
router.patch('/:id/read', protect, async (req, res) => {
  try {
    await Message.findByIdAndUpdate(req.params.id, { read: true });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Delete (soft) ────────────────────────────────────────────────
router.delete('/:id', protect, async (req, res) => {
  try {
    const msg = await Message.findById(req.params.id);
    if (!msg) return res.status(404).json({ message: 'Not found' });

    if (msg.senderId.toString() === req.user._id.toString()) {
      msg.deletedBySender = true;
    } else if (msg.recipientId.toString() === req.user._id.toString()) {
      msg.deletedByRecipient = true;
    } else {
      return res.status(403).json({ message: 'Forbidden' });
    }
    await msg.save();
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
