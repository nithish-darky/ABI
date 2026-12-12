const mongoose = require('mongoose')

const conversationSchema = new mongoose.Schema(
  {
    conversationKey: { type: String, required: true, unique: true },
    members: { type: [String], required: true, validate: (members) => members.length === 2 },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', default: null },
    serviceContext: {
      title: { type: String, default: '' },
      price: { type: Number, default: null },
      currency: { type: String, default: 'INR' },
    },
    lastMessage: { type: String, default: '' },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
)

conversationSchema.index({ members: 1, lastMessageAt: -1 })

module.exports = mongoose.model('Conversation', conversationSchema)
