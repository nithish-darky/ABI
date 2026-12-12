const mongoose = require('mongoose')
const Service = require('../models/Service')
const Notification = require('../models/Notification')
const User = require('../models/User')
const requireRole = require('../middleware/requireRole')
const { belongsToUser, isCloudinaryImageUrl } = require('../lib/cloudinary')

function escapedPattern(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function validateService(input, ownerId) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Service details must be sent as an object.' }
  }

  const textFields = {
    title: 140,
    category: 80,
    shortDescription: 260,
    description: 5000,
    requirements: 3000,
    additionalInfo: 3000,
  }
  const values = {}

  for (const [field, maxLength] of Object.entries(textFields)) {
    if (['requirements', 'additionalInfo'].includes(field)) {
      if (input[field] === undefined || input[field] === null) {
        values[field] = ''
        continue
      }
      if (typeof input[field] !== 'string' || input[field].trim().length > maxLength) {
        return { error: `${field} must be text with ${maxLength} characters or fewer.` }
      }
      values[field] = input[field].trim()
      continue
    }
    if (typeof input[field] !== 'string' || input[field].trim().length === 0 || input[field].trim().length > maxLength) {
      return { error: `${field} is required and must be ${maxLength} characters or fewer.` }
    }
    values[field] = input[field].trim()
  }

  if (typeof input.price !== 'number' || !Number.isFinite(input.price) || input.price < 0) {
    return { error: 'Price must be a non-negative number.' }
  }
  if (!Number.isInteger(input.deliveryDays) || input.deliveryDays < 1 || input.deliveryDays > 365) {
    return { error: 'Delivery time must be between 1 and 365 days.' }
  }
  if (input.currency !== undefined && (typeof input.currency !== 'string' || !/^[A-Za-z]{3}$/.test(input.currency))) {
    return { error: 'Currency must be a three-letter currency code.' }
  }
  for (const field of ['images', 'included', 'technologies']) {
    if (input[field] !== undefined
      && (!Array.isArray(input[field]) || input[field].length > 20
        || input[field].some((value) => typeof value !== 'string' || value.trim().length > 300))) {
      return { error: `${field} must be a list of up to 20 text values.` }
    }
    values[field] = (input[field] || []).map((value) => value.trim()).filter(Boolean)
  }
  for (const url of values.images) {
    try {
      if (!['http:', 'https:'].includes(new URL(url).protocol)) return { error: 'Service image URLs must use HTTP or HTTPS.' }
    } catch {
      return { error: 'Service image URLs must be valid HTTP or HTTPS addresses.' }
    }
  }
  let imageMetadata
  if (input.imageMetadata !== undefined && input.imageMetadata !== null) {
    imageMetadata = input.imageMetadata
    if (!imageMetadata || typeof imageMetadata !== 'object' || Array.isArray(imageMetadata)) {
      return { error: 'Service image metadata must be an object.' }
    }
    if (!belongsToUser(imageMetadata.publicId, ownerId)) {
      return { error: 'Service image must be uploaded to your account.' }
    }
    if (!isCloudinaryImageUrl(values.images[0])) {
      return { error: 'Service image URL must match its Cloudinary upload.' }
    }
    for (const field of ['width', 'height', 'bytes']) {
      if (imageMetadata[field] !== undefined && (!Number.isInteger(imageMetadata[field]) || imageMetadata[field] < 1)) {
        return { error: `Service image ${field} must be a positive integer.` }
      }
    }
    if (imageMetadata.format !== undefined && !['jpg', 'jpeg', 'png', 'webp'].includes(imageMetadata.format)) {
      return { error: 'Service image format is not supported.' }
    }
  }
  if (input.status !== undefined && !['draft', 'published', 'unpublished'].includes(input.status)) {
    return { error: 'Service status must be draft, published, or unpublished.' }
  }

  return {
    values: {
      ...values,
      imageMetadata: input.imageMetadata === null ? null : imageMetadata,
      price: input.price,
      currency: 'INR',
      deliveryDays: input.deliveryDays,
      status: input.status || 'published',
    },
  }
}

async function addBusinessDetails(services) {
  const ownerIds = [...new Set(services.map((service) => service.ownerId))]
  const users = await User.find({ googleId: { $in: ownerIds } })
    .select('googleId name picture profile.businessName profile.businessCategory profile.location')
    .lean()
  const businesses = new Map(users.map((user) => [user.googleId, user]))

  return services.map((service) => ({
    ...service,
    business: businesses.get(service.ownerId)
      ? {
          googleId: service.ownerId,
          name: businesses.get(service.ownerId).profile?.businessName || businesses.get(service.ownerId).name,
          picture: businesses.get(service.ownerId).picture,
          category: businesses.get(service.ownerId).profile?.businessCategory || '',
          location: businesses.get(service.ownerId).profile?.location || '',
        }
      : null,
  }))
}

function registerServiceRoutes(app, { requireJwt, optionalJwt, requireDatabase, io }) {
  app.get('/api/services', requireDatabase, async (req, res, next) => {
    try {
      const filter = { status: 'published' }
      const search = typeof req.query.search === 'string' ? req.query.search.trim() : ''
      if (search) {
        const pattern = new RegExp(escapedPattern(search), 'i')
        filter.$or = [
          { title: pattern },
          { category: pattern },
          { shortDescription: pattern },
          { description: pattern },
          { technologies: pattern },
        ]
      }
      if (typeof req.query.category === 'string' && req.query.category.trim()) {
        filter.category = new RegExp(`^${escapedPattern(req.query.category.trim())}$`, 'i')
      }
      if (typeof req.query.technology === 'string' && req.query.technology.trim()) {
        filter.technologies = new RegExp(escapedPattern(req.query.technology.trim()), 'i')
      }
      if (req.query.minPrice !== undefined || req.query.maxPrice !== undefined) {
        filter.price = {}
        if (req.query.minPrice !== undefined) filter.price.$gte = Number(req.query.minPrice)
        if (req.query.maxPrice !== undefined) filter.price.$lte = Number(req.query.maxPrice)
        if (Object.values(filter.price).some((value) => !Number.isFinite(value) || value < 0)) {
          return res.status(400).json({ message: 'Price filters must be non-negative numbers.' })
        }
      }
      if (req.query.maxDelivery !== undefined) {
        const maxDelivery = Number(req.query.maxDelivery)
        if (!Number.isInteger(maxDelivery) || maxDelivery < 1 || maxDelivery > 365) {
          return res.status(400).json({ message: 'Maximum delivery time must be between 1 and 365 days.' })
        }
        filter.deliveryDays = { $lte: maxDelivery }
      }
      if (typeof req.query.location === 'string' && req.query.location.trim()) {
        const users = await User.find({
          role: 'Business',
          'profile.location': new RegExp(escapedPattern(req.query.location.trim()), 'i'),
        }).select('googleId').lean()
        filter.ownerId = { $in: users.map((user) => user.googleId) }
      }

      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
      const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12))
      const sortOptions = {
        newest: { createdAt: -1 },
        price_asc: { price: 1, createdAt: -1 },
        price_desc: { price: -1, createdAt: -1 },
        popular: { views: -1, createdAt: -1 },
      }
      const sort = sortOptions[req.query.sort] || sortOptions.newest

      const [services, total] = await Promise.all([
        Service.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
        Service.countDocuments(filter),
      ])
      return res.json({
        services: await addBusinessDetails(services),
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      })
    } catch (error) {
      return next(error)
    }
  })

  app.get('/api/my/services', requireJwt, requireDatabase, requireRole('Business'), async (req, res, next) => {
    try {
      const services = await Service.find({ ownerId: req.user.sub }).sort({ updatedAt: -1 }).lean()
      return res.json({ services })
    } catch (error) {
      return next(error)
    }
  })

  app.post('/api/services', requireJwt, requireDatabase, requireRole('Business'), async (req, res, next) => {
    const { values, error } = validateService(req.body, req.user.sub)
    if (error) return res.status(400).json({ message: error })

    try {
      const service = await Service.create({ ...values, ownerId: req.user.sub })
      return res.status(201).json({ service })
    } catch (error) {
      return next(error)
    }
  })

  app.get('/api/services/:serviceId', optionalJwt, requireDatabase, async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.serviceId)) {
      return res.status(400).json({ message: 'Service ID is invalid.' })
    }

    try {
      const service = await Service.findOneAndUpdate(
        { _id: req.params.serviceId, status: 'published' },
        { $inc: { views: 1 } },
        { returnDocument: 'after' },
      ).lean()
      if (!service) return res.status(404).json({ message: 'Service was not found.' })

      if (req.user?.sub) {
        await User.updateOne(
          { googleId: req.user.sub },
          { $pull: { recentlyViewedServices: service._id } },
        )
        await User.updateOne(
          { googleId: req.user.sub },
          { $push: { recentlyViewedServices: { $each: [service._id], $position: 0, $slice: 20 } } },
        )
      }

      const [serviceWithBusiness] = await addBusinessDetails([service])
      return res.json({ service: serviceWithBusiness })
    } catch (error) {
      return next(error)
    }
  })

  app.put('/api/services/:serviceId', requireJwt, requireDatabase, requireRole('Business'), async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.serviceId)) {
      return res.status(400).json({ message: 'Service ID is invalid.' })
    }
    const { values, error } = validateService(req.body, req.user.sub)
    if (error) return res.status(400).json({ message: error })

    let notifications = []
    try {
      const filter = { _id: req.params.serviceId, ownerId: req.user.sub }
      const existing = await Service.findOne(filter)
      if (!existing) return res.status(404).json({ message: 'Service was not found.' })
      const changed = ['title', 'category', 'shortDescription', 'description', 'price', 'status']
        .some((field) => String(existing[field]) !== String(values[field]))
      const recipients = changed
        ? await User.find({ savedServices: existing._id, googleId: { $ne: req.user.sub } }).select('googleId').lean()
        : []
      notifications = recipients.length
        ? await Notification.insertMany(recipients.map((recipient) => ({
            recipientId: recipient.googleId,
            type: 'service',
            title: 'A saved service was updated',
            body: `${values.title} has new details.`,
            resourceType: 'service',
            resourceId: existing.id,
          })))
        : []
      const service = await Service.findOneAndUpdate(
        filter,
        { $set: values },
        { returnDocument: 'after', runValidators: true },
      )
      if (!service) {
        if (notifications.length) await Notification.deleteMany({ _id: { $in: notifications.map((item) => item._id) } })
        notifications = []
        return res.status(404).json({ message: 'Service was not found.' })
      }
      notifications.forEach((notification) => {
        io?.to(`user:${notification.recipientId}`).emit('notification:new', notification.toObject())
      })
      return res.json({ service })
    } catch (error) {
      if (notifications.length) {
        try {
          await Notification.deleteMany({ _id: { $in: notifications.map((item) => item._id) } })
        } catch (cleanupError) {
          return next(cleanupError)
        }
      }
      return next(error)
    }
  })

  app.delete('/api/services/:serviceId', requireJwt, requireDatabase, requireRole('Business'), async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.serviceId)) {
      return res.status(400).json({ message: 'Service ID is invalid.' })
    }

    try {
      const service = await Service.findOneAndDelete({ _id: req.params.serviceId, ownerId: req.user.sub })
      if (!service) return res.status(404).json({ message: 'Service was not found.' })
      await User.updateMany({ savedServices: service._id }, { $pull: { savedServices: service._id } })
      return res.json({ message: 'Service deleted.' })
    } catch (error) {
      return next(error)
    }
  })
}

module.exports = { registerServiceRoutes, addBusinessDetails }
