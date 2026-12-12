const mongoose = require('mongoose')
const Notification = require('../models/Notification')

function registerNotificationRoutes(app, { requireJwt, requireDatabase }) {
  app.get('/api/notifications', requireJwt, requireDatabase, async (req, res, next) => {
    try {
      const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
      const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20))
      const [notifications, total, unreadCount] = await Promise.all([
        Notification.find({ recipientId: req.user.sub })
          .sort({ createdAt: -1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        Notification.countDocuments({ recipientId: req.user.sub }),
        Notification.countDocuments({ recipientId: req.user.sub, readAt: null }),
      ])
      return res.json({
        notifications,
        unreadCount,
        pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      })
    } catch (error) {
      return next(error)
    }
  })

  app.delete('/api/notifications', requireJwt, requireDatabase, async (req, res, next) => {
    try {
      const result = await Notification.deleteMany({ recipientId: req.user.sub })
      return res.json({ deletedCount: result.deletedCount })
    } catch (error) {
      return next(error)
    }
  })

  app.patch('/api/notifications/read-all', requireJwt, requireDatabase, async (req, res, next) => {
    try {
      const result = await Notification.updateMany(
        { recipientId: req.user.sub, readAt: null },
        { $set: { readAt: new Date() } },
      )
      return res.json({ updatedCount: result.modifiedCount })
    } catch (error) {
      return next(error)
    }
  })

  app.patch('/api/notifications/:notificationId/read', requireJwt, requireDatabase, async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.notificationId)) {
      return res.status(400).json({ message: 'Notification ID is invalid.' })
    }

    try {
      const notification = await Notification.findOneAndUpdate(
        { _id: req.params.notificationId, recipientId: req.user.sub },
        { $set: { readAt: new Date() } },
        { returnDocument: 'after' },
      )
      if (!notification) return res.status(404).json({ message: 'Notification was not found.' })
      return res.json({ notification })
    } catch (error) {
      return next(error)
    }
  })
}

module.exports = registerNotificationRoutes
