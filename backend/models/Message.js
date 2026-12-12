const mongoose = require('mongoose')

const MAX_MESSAGE_WORDS = 100

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      required: true,
      index: true,
    },
    senderId: { type: String, required: true },
    text: {
      type: String,
      default: '',
      trim: true,
      maxlength: 5000,
      validate: {
        validator: (value) => {
          const trimmed = typeof value === 'string' ? value.trim() : ''
          return !trimmed || trimmed.split(/\s+/u).length <= MAX_MESSAGE_WORDS
        },
        message: `Message must be ${MAX_MESSAGE_WORDS} words or fewer.`,
      },
    },
    attachments: {
      type: [{
        url: { type: String, required: true },
        name: { type: String, default: '' },
      }],
      default: [],
    },
    readBy: { type: [String], default: [] },
  },
  { timestamps: true },
)

messageSchema.index({ conversationId: 1, createdAt: -1 })

module.exports = mongoose.model('Message', messageSchema)
