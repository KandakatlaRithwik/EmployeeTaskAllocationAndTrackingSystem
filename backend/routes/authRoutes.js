const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const User = require('../models/User');

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'supersecret123';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

// ── Email transporter (falls back gracefully if not configured) ──
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function emailConfigured() {
  return Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);
}

// ✅ NEW: Check if a manager ID exists (used during employee registration)
router.get('/check-manager', async (req, res) => {
  try {
    const { managerId } = req.query;
    if (!managerId) return res.status(400).json({ exists: false, message: 'managerId is required' });

    const manager = await User.findOne({ 
      employeeId: managerId, 
      role: { $in: ['manager', 'admin'] } 
    });
    
    res.json({ 
      exists: !!manager, 
      managerName: manager ? manager.name : null,
      companyName: manager ? manager.companyName : null
    });
  } catch (error) {
    res.status(500).json({ exists: false, message: error.message });
  }
});

// Register User
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, companyName, employeeId, managerId, department } = req.body;
    
    // Check if user exists
    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }
    
    // For managers: validate employeeId uniqueness if provided
    if ((role === 'manager' || role === 'admin') && employeeId) {
      const empIdExists = await User.findOne({ employeeId });
      if (empIdExists) {
        return res.status(400).json({ message: 'This Manager ID is already taken. Please choose another.' });
      }
    }

    // For employees: validate that the provided managerId actually exists
    if (role === 'employee') {
      if (!managerId) {
        return res.status(400).json({ message: 'Manager ID is required for employee registration' });
      }
      const managerExists = await User.findOne({ 
        employeeId: managerId, 
        role: { $in: ['manager', 'admin'] } 
      });
      if (!managerExists) {
        return res.status(400).json({ message: 'No manager found with this Manager ID' });
      }
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name, email, password: hashedPassword, role, companyName,
      department: department || undefined,
      // Manager gets their own employeeId as their unique identifier
      employeeId: (role === 'manager' || role === 'admin') ? (employeeId || undefined) : undefined,
      // Employee links to their manager via managerId
      managerId: role === 'employee' ? managerId : undefined,
    });

    const token = jwt.sign(
      { id: user._id, role: user.role, employeeId: user.employeeId, companyName: user.companyName },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    res.status(201).json({
      _id: user._id, name: user.name, email: user.email, role: user.role,
      employeeId: user.employeeId, managerId: user.managerId, companyName: user.companyName, token
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Login User
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });

    if (user && (await bcrypt.compare(password, user.password))) {
      const token = jwt.sign(
        { id: user._id, role: user.role, employeeId: user.employeeId, companyName: user.companyName },
        JWT_SECRET,
        { expiresIn: '30d' }
      );
      res.json({
        _id: user._id, name: user.name, email: user.email, role: user.role,
        employeeId: user.employeeId, managerId: user.managerId, companyName: user.companyName, token
      });
    } else {
      res.status(401).json({ message: 'Invalid email or password' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ── Forgot Password ──────────────────────────────────────────────
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: 'No account found with that email' });
    if (!emailConfigured()) return res.status(500).json({ message: 'Email service is not configured. Please set EMAIL_USER and EMAIL_PASS.' });

    const otp = generateOTP();
    user.resetPasswordOTP = otp;
    user.resetPasswordOTPExpires = Date.now() + 15 * 60 * 1000; // 15 minutes
    await user.save();

    try {
      await transporter.sendMail({
        from: `"TaskFlow" <${process.env.EMAIL_USER}>`,
        to: user.email,
        subject: 'TaskFlow — Your password reset code',
        html: `
          <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:32px;background:#0f1117;border-radius:12px;color:#f0f0f0;">
            <h2 style="color:#4f6ef7;font-size:22px;margin-bottom:8px;">Password Reset Code</h2>
            <p style="color:#aaa;font-size:14px;">Hi ${user.name}, use the code below to reset your password. It expires in 15 minutes.</p>
            <div style="margin:24px 0;padding:18px 24px;background:#14171f;border-radius:12px;font-size:28px;letter-spacing:5px;text-align:center;font-weight:700;color:#fff;">${otp}</div>
            <p style="color:#555;font-size:12px;">If you didn't request this, ignore this email.</p>
          </div>
        `,
      });
    } catch (mailErr) {
      console.error('Email send failed:', mailErr.message);
      return res.status(500).json({ message: 'Failed to send OTP email. Please try again later.' });
    }

    res.json({ message: 'OTP sent to your email address. Please enter it below to reset your password.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/reset-password-otp', async (req, res) => {
  try {
    const { email, otp, password } = req.body;
    if (!email || !otp || !password) return res.status(400).json({ message: 'Email, OTP, and new password are required.' });

    const user = await User.findOne({ email, resetPasswordOTP: otp, resetPasswordOTPExpires: { $gt: Date.now() } });
    if (!user) return res.status(400).json({ message: 'Invalid or expired OTP.' });

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.resetPasswordOTP = undefined;
    user.resetPasswordOTPExpires = undefined;
    await user.save();

    res.json({ message: 'Password reset successful. You can now sign in with your new password.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── Reset Password ───────────────────────────────────────────────
router.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password) return res.status(400).json({ message: 'Token and password required' });

    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) return res.status(400).json({ message: 'Invalid or expired reset token' });

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(password, salt);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ message: 'Password reset successful. You can now log in.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
