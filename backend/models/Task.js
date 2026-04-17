const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  desc: { type: String },
  status: { type: String, enum: ['Todo', 'In Progress', 'In Review', 'Done'], default: 'Todo' },
  priority: { type: String, enum: ['Low', 'Medium', 'High', 'Critical'], default: 'Medium' },
  due: { type: Date },
  estimatedHours: { type: Number },
  tags: [{ type: String }],
  progress: { type: Number, default: 0 },
  assigneeId: { type: String },
  assigneeName: { type: String },
  projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  files: [{ name: String, url: String }]
}, { timestamps: true });

module.exports = mongoose.model('Task', taskSchema);
