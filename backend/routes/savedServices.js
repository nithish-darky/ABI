const mongoose = require('mongoose')
const User = require('../models/User')
const Service = require('../models/Service')
const requireRole = require('../middleware/requireRole')
const { addBusinessDetails } = require('./services')

function registerSavedServiceRoutes(app, { requireJwt, requireDatabase }) {
  app.get('/api/saved-services', requireJwt, requireDatabase, requireRole('Customer'), async (req, res, next) => {
    try {
      const user = await User.findOne({ googleId: req.user.sub }).select('savedServices').lean()
      if (!user) return res.status(404).json({ message: 'User profile was not found.' })

      const services = await Service.find({
        _id: { $in: user.savedServices || [] },
        status: 'published',
      }).sort({ createdAt: -1 }).lean()
      return res.json({ services: await addBusinessDetails(services) })
    } catch (error) {
      return next(error)
    }
  })

  app.post('/api/saved-services/:serviceId', requireJwt, requireDatabase, requireRole('Customer'), async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.serviceId)) {
      return res.status(400).json({ message: 'Service ID is invalid.' })
    }

    try {
      const service = await Service.exists({ _id: req.params.serviceId, status: 'published' })
      if (!service) return res.status(404).json({ message: 'Published service was not found.' })

      await User.updateOne(
        { googleId: req.user.sub },
        { $addToSet: { savedServices: req.params.serviceId } },
      )
      return res.json({ saved: true })
    } catch (error) {
      return next(error)
    }
  })

  app.delete('/api/saved-services/:serviceId', requireJwt, requireDatabase, requireRole('Customer'), async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.serviceId)) {
      return res.status(400).json({ message: 'Service ID is invalid.' })
    }

    try {
      await User.updateOne(
        { googleId: req.user.sub },
        { $pull: { savedServices: req.params.serviceId } },
      )
      return res.json({ saved: false })
    } catch (error) {
      return next(error)
    }
  })
}

module.exports = registerSavedServiceRoutes
