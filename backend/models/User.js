const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['employee', 'manager', 'admin'], default: 'employee' },
  companyName: { type: String },
  employeeId: { type: String, unique: true, sparse: true },
  managerId: { type: String },
  department: { type: String },
  resetPasswordToken:       { type: String },
  resetPasswordExpires:     { type: Date },
  resetPasswordOTP:         { type: String },
  resetPasswordOTPExpires:  { type: Date },
  avatar:                   { type: String },  // base64 data URL or external URL
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);

