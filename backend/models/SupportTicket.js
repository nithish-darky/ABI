const mongoose = require('mongoose')

const supportTicketSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true },
    subject: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 5000 },
    status: { type: String, enum: ['open', 'in_progress', 'closed'], default: 'open' },
  },
  { timestamps: true },
)

module.exports = mongoose.model('SupportTicket', supportTicketSchema)
