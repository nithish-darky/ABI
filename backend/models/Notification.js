const mongoose = require('mongoose')

const notificationSchema = new mongoose.Schema(
  {
    recipientId: { type: String, required: true, index: true },
    type: { type: String, required: true, maxlength: 60 },
    title: { type: String, required: true, maxlength: 160 },
    body: { type: String, default: '', maxlength: 500 },
    resourceType: { type: String, default: '' },
    resourceId: { type: String, default: '' },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
)

notificationSchema.index({ recipientId: 1, createdAt: -1 })

module.exports = mongoose.model('Notification', notificationSchema)
