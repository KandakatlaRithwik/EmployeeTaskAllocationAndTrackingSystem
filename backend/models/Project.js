const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema({
  name:        { type: String, required: true },
  description: { type: String, default: '' },
  managerId:   { type: String, required: true },   // manager's employeeId (e.g. MGR001)
  memberIds:   [{ type: String }],                  // employee IDs who are members
  status:      { type: String, enum: ['Active', 'Completed', 'On Hold'], default: 'Active' },
  color:       { type: String, default: '#4f6ef7' },
}, { timestamps: true });

module.exports = mongoose.model('Project', projectSchema);
