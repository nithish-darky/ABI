const mongoose = require('mongoose')

const serviceSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    category: { type: String, required: true, trim: true, maxlength: 80, index: true },
    shortDescription: { type: String, required: true, trim: true, maxlength: 260 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    images: { type: [String], default: [] },
    imageMetadata: {
      publicId: { type: String, trim: true, maxlength: 255 },
      width: { type: Number, min: 1 },
      height: { type: Number, min: 1 },
      format: { type: String, trim: true, maxlength: 20 },
      bytes: { type: Number, min: 1 },
    },
    included: { type: [String], default: [] },
    technologies: { type: [String], default: [], index: true },
    requirements: { type: String, default: '', maxlength: 3000 },
    price: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR', uppercase: true, minlength: 3, maxlength: 3 },
    deliveryDays: { type: Number, required: true, min: 1, max: 365 },
    additionalInfo: { type: String, default: '', maxlength: 3000 },
    status: { type: String, enum: ['draft', 'published', 'unpublished'], default: 'published', index: true },
    views: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
)

serviceSchema.index({ status: 1, createdAt: -1 })

module.exports = mongoose.model('Service', serviceSchema)
