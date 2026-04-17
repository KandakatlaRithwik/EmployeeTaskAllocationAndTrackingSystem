const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  senderId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  subject:     { type: String, default: '(no subject)' },
  body:        { type: String, required: true },
  projectId:   { type: mongoose.Schema.Types.ObjectId, ref: 'Project' },
  read:        { type: Boolean, default: false },
  deletedBySender:    { type: Boolean, default: false },
  deletedByRecipient: { type: Boolean, default: false },
}, { timestamps: true });

module.exports = mongoose.model('Message', messageSchema);
