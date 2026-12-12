const SupportTicket = require('../models/SupportTicket')

function registerSupportRoutes(app, { requireJwt, requireDatabase }) {
  app.get('/api/support/tickets', requireJwt, requireDatabase, async (req, res, next) => {
    try {
      const tickets = await SupportTicket.find({ ownerId: req.user.sub })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean()
      return res.json({ tickets })
    } catch (error) {
      return next(error)
    }
  })

  app.post('/api/support/tickets', requireJwt, requireDatabase, async (req, res, next) => {
    const { subject, message } = req.body || {}
    if (typeof subject !== 'string' || subject.trim().length === 0 || subject.trim().length > 160) {
      return res.status(400).json({ message: 'Subject is required and must be 160 characters or fewer.' })
    }
    if (typeof message !== 'string' || message.trim().length === 0 || message.trim().length > 5000) {
      return res.status(400).json({ message: 'Message is required and must be 5,000 characters or fewer.' })
    }

    try {
      const ticket = await SupportTicket.create({
        ownerId: req.user.sub,
        subject: subject.trim(),
        message: message.trim(),
      })
      return res.status(201).json({ ticket })
    } catch (error) {
      return next(error)
    }
  })
}

module.exports = registerSupportRoutes
