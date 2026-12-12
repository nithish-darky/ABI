const mongoose = require('mongoose')
const Project = require('../models/Project')
const User = require('../models/User')
const requireRole = require('../middleware/requireRole')
const { belongsToUser, isCloudinaryImageUrl } = require('../lib/cloudinary')

function validateProject(input, ownerId) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Project details must be sent as an object.' }
  }
  const { title, description, budget, category, type, technologies, role, image, liveUrl, githubUrl } = input
  if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 120) {
    return { error: 'Project title is required and must be 120 characters or fewer.' }
  }
  if (typeof description !== 'string' || description.trim().length === 0 || description.trim().length > 3000) {
    return { error: 'Project description is required and must be 3,000 characters or fewer.' }
  }
  if (budget !== undefined && budget !== null && (typeof budget !== 'number' || !Number.isFinite(budget) || budget < 0)) {
    return { error: 'Budget must be a non-negative number.' }
  }
  for (const [field, value, maxLength] of [
    ['category', category, 80],
    ['type', type, 80],
    ['role', role, 120],
    ['image', image, 2048],
    ['liveUrl', liveUrl, 2048],
    ['githubUrl', githubUrl, 2048],
  ]) {
    if (value !== undefined && (typeof value !== 'string' || value.length > maxLength)) {
      return { error: `${field} must be text with at most ${maxLength} characters.` }
    }
  }
  if (technologies !== undefined && (
    !Array.isArray(technologies)
    || technologies.length > 20
    || technologies.some((technology) => typeof technology !== 'string' || technology.trim().length > 80)
  )) {
    return { error: 'Technologies must be a list of up to 20 short text values.' }
  }
  for (const field of ['image', 'liveUrl', 'githubUrl']) {
    if (!input[field]) continue
    try {
      const url = new URL(input[field])
      if (!['http:', 'https:'].includes(url.protocol)) return { error: `${field} must use HTTP or HTTPS.` }
    } catch {
      return { error: `${field} must be a valid HTTP or HTTPS URL.` }
    }
  }

  const imageMetadata = input.imageMetadata
  if (imageMetadata !== undefined && imageMetadata !== null) {
    if (!imageMetadata || typeof imageMetadata !== 'object' || Array.isArray(imageMetadata)) {
      return { error: 'Project image metadata must be an object.' }
    }
    if (!belongsToUser(imageMetadata.publicId, ownerId)) {
      return { error: 'Project image must be uploaded to your account.' }
    }
    if (!isCloudinaryImageUrl(image)) {
      return { error: 'Project image URL must match its Cloudinary upload.' }
    }
    for (const field of ['width', 'height', 'bytes']) {
      if (imageMetadata[field] !== undefined && (!Number.isInteger(imageMetadata[field]) || imageMetadata[field] < 1)) {
        return { error: `Project image ${field} must be a positive integer.` }
      }
    }
    if (imageMetadata.format !== undefined && !['jpg', 'jpeg', 'png', 'webp'].includes(imageMetadata.format)) {
      return { error: 'Project image format is not supported.' }
    }
  }

  return {
    values: {
      title: title.trim(),
      description: description.trim(),
      budget: budget ?? null,
      category: category?.trim() || '',
      type: type?.trim() || '',
      technologies: (technologies || []).map((technology) => technology.trim()).filter(Boolean),
      role: role?.trim() || '',
      image: image?.trim() || '',
      imageMetadata: input.imageMetadata === null ? null : imageMetadata,
      liveUrl: liveUrl?.trim() || '',
      githubUrl: githubUrl?.trim() || '',
    },
  }
}

function registerProjectRoutes(app, { requireJwt, requireDatabase }) {
  app.get('/api/projects', requireJwt, requireDatabase, async (req, res, next) => {
    const scope = req.query.scope || 'open'
    if (scope !== 'open' && scope !== 'mine') {
      return res.status(400).json({ message: 'Project scope must be "open" or "mine".' })
    }

    try {
      if (scope === 'mine') {
        const user = await User.findOne({ googleId: req.user.sub }).select('role')
        if (!user || user.role !== 'Business') {
          return res.status(403).json({ message: 'Business role is required to manage posted projects.' })
        }
      }

      const filter = scope === 'mine'
        ? { ownerId: req.user.sub }
        : { status: 'open' }
      const projects = await Project.find(filter)
        .sort({ createdAt: -1 })
        .lean()
      return res.json({ projects })
    } catch (error) {
      return next(error)
    }
  })

  app.post('/api/projects', requireJwt, requireDatabase, requireRole('Business'), async (req, res, next) => {
    const { values, error } = validateProject(req.body, req.user.sub)
    if (error) return res.status(400).json({ message: error })
    try {
      const project = await Project.create({
        ...values,
        ownerId: req.user.sub,
        ownerName: req.user.name || req.user.email,
      })
      return res.status(201).json({ project })
    } catch (createError) {
      return next(createError)
    }
  })

  app.put('/api/projects/:projectId', requireJwt, requireDatabase, requireRole('Business'), async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.projectId)) {
      return res.status(400).json({ message: 'Project ID is invalid.' })
    }
    const { values, error } = validateProject(req.body, req.user.sub)
    if (error) return res.status(400).json({ message: error })

    try {
      const project = await Project.findOneAndUpdate(
        { _id: req.params.projectId, ownerId: req.user.sub },
        { $set: values },
        { returnDocument: 'after', runValidators: true },
      )
      if (!project) return res.status(404).json({ message: 'Project was not found.' })
      return res.json({ project })
    } catch (updateError) {
      return next(updateError)
    }
  })

  app.delete('/api/projects/:projectId', requireJwt, requireDatabase, requireRole('Business'), async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.projectId)) {
      return res.status(400).json({ message: 'Project ID is invalid.' })
    }
    try {
      const project = await Project.findOneAndDelete({
        _id: req.params.projectId,
        ownerId: req.user.sub,
      })
      if (!project) return res.status(404).json({ message: 'Project was not found.' })
      return res.json({ message: 'Project deleted.' })
    } catch (error) {
      return next(error)
    }
  })
}

module.exports = registerProjectRoutes
