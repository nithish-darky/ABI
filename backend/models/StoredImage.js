const mongoose = require('mongoose')

const storedImageSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true },
    scope: { type: String, enum: ['general', 'project', 'service', 'profile'], required: true },
    contentType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
    data: { type: Buffer, required: true },
    bytes: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
  },
  { timestamps: true },
)

module.exports = mongoose.model('StoredImage', storedImageSchema)
