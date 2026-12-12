const mongoose = require('mongoose')

const projectSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    category: { type: String, trim: true, maxlength: 80, default: '' },
    type: { type: String, trim: true, maxlength: 80, default: '' },
    technologies: { type: [String], default: [] },
    role: { type: String, trim: true, maxlength: 120, default: '' },
    image: { type: String, trim: true, maxlength: 2048, default: '' },
    imageMetadata: {
      publicId: { type: String, trim: true, maxlength: 255 },
      width: { type: Number, min: 1 },
      height: { type: Number, min: 1 },
      format: { type: String, trim: true, maxlength: 20 },
      bytes: { type: Number, min: 1 },
    },
    liveUrl: { type: String, trim: true, maxlength: 2048, default: '' },
    githubUrl: { type: String, trim: true, maxlength: 2048, default: '' },
    budget: {
      type: Number,
      min: 0,
      default: null,
    },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'completed'],
      default: 'open',
    },
    ownerId: {
      type: String,
      required: true,
      index: true,
    },
    ownerName: {
      type: String,
      required: true,
    },
  },
  { timestamps: true },
)

module.exports = mongoose.model('Project', projectSchema)
