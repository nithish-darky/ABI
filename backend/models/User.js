const mongoose = require('mongoose')

const userSchema = new mongoose.Schema(
  {
    googleId: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    loginEmail: { type: String, lowercase: true, trim: true, select: false },
    authProvider: { type: String, enum: ['google', 'password'], default: 'google' },
    passwordHash: { type: String, select: false },
    name: { type: String, default: '' },
    picture: { type: String, default: '' },
    pictureMetadata: {
      publicId: { type: String, trim: true, maxlength: 255 },
      width: { type: Number, min: 1 },
      height: { type: Number, min: 1 },
      format: { type: String, trim: true, maxlength: 20 },
      bytes: { type: Number, min: 1 },
    },
    role: { type: String, enum: ['Business', 'Customer'], default: null },
    onboardingCompleted: { type: Boolean, default: false },
    profileViews: { type: Number, default: 0, min: 0 },
    savedServices: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Service' }],
    recentlyViewedServices: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Service' }],
    profile: {
      fullName: { type: String, default: '' },
      location: { type: String, default: '' },
      about: { type: String, default: '' },
      coverImage: { type: String, default: '', maxlength: 2048 },
      businessName: { type: String, default: '' },
      businessCategory: { type: String, default: '' },
      skills: { type: [String], default: [] },
      technologies: { type: [String], default: [] },
      experience: { type: String, default: '' },
      portfolio: {
        type: [{
          title: { type: String, trim: true },
          url: { type: String, trim: true },
          description: { type: String, trim: true },
        }],
        default: [],
      },
      interestedServices: { type: [String], default: [] },
      preferredTechnologies: { type: [String], default: [] },
      budgetRange: {
        min: { type: Number, min: 0, default: null },
        max: { type: Number, min: 0, default: null },
      },
      requirements: { type: String, default: '' },
      website: { type: String, default: '' },
      showProfile: { type: Boolean, default: true },
    },
    preferences: {
      theme: { type: String, enum: ['light', 'dark'], default: 'light' },
      notifications: {
        email: { type: Boolean, default: true },
        inApp: { type: Boolean, default: true },
      },
      privacy: {
        showProfile: { type: Boolean, default: true },
      },
    },
  },
  { timestamps: true },
)

userSchema.index({ loginEmail: 1 }, { unique: true, sparse: true })

module.exports = mongoose.model('User', userSchema)
