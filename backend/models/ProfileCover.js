const mongoose = require('mongoose')

const profileCoverSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, unique: true, index: true },
    contentType: { type: String, required: true, enum: ['image/jpeg', 'image/png', 'image/webp'] },
    data: { type: Buffer, required: true },
    bytes: { type: Number, required: true, min: 1, max: 5 * 1024 * 1024 },
  },
  { timestamps: true },
)

module.exports = mongoose.model('ProfileCover', profileCoverSchema)
