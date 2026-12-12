const User = require('../models/User')
const Service = require('../models/Service')
const Project = require('../models/Project')
const Conversation = require('../models/Conversation')
const Message = require('../models/Message')
const Notification = require('../models/Notification')

function escapedPattern(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildProfileUpdates(input, role) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return { error: 'Profile details must be sent as an object.' }
  }

  const allowedFields = [
    'fullName', 'location', 'about', 'businessName', 'businessCategory',
    'skills', 'technologies', 'experience', 'portfolio', 'interestedServices',
    'preferredTechnologies', 'budgetRange', 'requirements', 'website',
  ]
  const updates = {}

  for (const field of allowedFields) {
    if (!(field in input)) continue
    const value = input[field]
    if (['skills', 'technologies', 'interestedServices', 'preferredTechnologies'].includes(field)) {
      if (!Array.isArray(value) || value.length > 50 || value.some((entry) => typeof entry !== 'string' || entry.trim().length > 80)) {
        return { error: `${field} must be a list of up to 50 short text values.` }
      }
      updates[`profile.${field}`] = value.map((entry) => entry.trim()).filter(Boolean)
      continue
    }

    if (field === 'portfolio') {
      if (!Array.isArray(value) || value.length > 20) {
        return { error: 'Portfolio must contain no more than 20 items.' }
      }
      for (const item of value) {
        if (!item || typeof item !== 'object' || typeof item.title !== 'string' || typeof item.url !== 'string') {
          return { error: 'Each portfolio item must include a title and URL.' }
        }
        try {
          const url = new URL(item.url)
          if (!['http:', 'https:'].includes(url.protocol)) return { error: 'Portfolio URLs must use HTTP or HTTPS.' }
        } catch {
          return { error: 'Portfolio URLs must be valid HTTP or HTTPS addresses.' }
        }
      }
      updates['profile.portfolio'] = value
      continue
    }

    if (field === 'budgetRange') {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        return { error: 'Budget range must include numeric minimum and maximum values.' }
      }
      const { min, max } = value
      if ((min !== null && min !== undefined && (!Number.isFinite(min) || min < 0))
        || (max !== null && max !== undefined && (!Number.isFinite(max) || max < 0))
        || (min !== null && min !== undefined && max !== null && max !== undefined && min > max)) {
        return { error: 'Budget range must use non-negative values with minimum no greater than maximum.' }
      }
      updates['profile.budgetRange.min'] = min ?? null
      updates['profile.budgetRange.max'] = max ?? null
      continue
    }

    const maxLength = field === 'about' || field === 'requirements' ? 3000 : 160
    if (typeof value !== 'string' || value.trim().length > maxLength) {
      return { error: `${field} must be text with at most ${maxLength} characters.` }
    }
    updates[`profile.${field}`] = value.trim()
  }

  if (role === 'Customer' && ('businessName' in input || 'businessCategory' in input)) {
    return { error: 'Business profile fields are only available for Business accounts.' }
  }
  if (role === 'Business' && ('interestedServices' in input || 'preferredTechnologies' in input || 'budgetRange' in input)) {
    return { error: 'Customer preference fields are only available for Customer accounts.' }
  }

  return { updates }
}

function registerAccountRoutes(app, { requireJwt, requireDatabase }) {
  app.get('/api/auth/me', requireJwt, requireDatabase, async (req, res, next) => {
    try {
      let user = await User.findOne({ googleId: req.user.sub }).lean()
      if (!user && typeof req.user.email === 'string') {
        user = await User.findOneAndUpdate(
          { googleId: req.user.sub },
          {
            $setOnInsert: {
              googleId: req.user.sub,
              email: req.user.email,
              name: req.user.name || '',
              picture: req.user.picture || '',
              'profile.fullName': req.user.name || '',
            },
          },
          { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true },
        ).lean()
      }
      if (!user) return res.status(404).json({ message: 'User profile was not found.' })

      return res.json({
        user: {
          googleId: user.googleId,
          email: user.email,
          name: user.profile?.fullName || user.name,
          picture: user.picture,
          pictureMetadata: user.pictureMetadata,
          authProvider: user.authProvider || 'google',
          role: user.role,
          onboardingCompleted: user.onboardingCompleted,
          profile: user.profile,
        },
      })
    } catch (error) {
      return next(error)
    }
  })

  app.put('/api/auth/role', requireJwt, requireDatabase, async (req, res, next) => {
    const { role } = req.body || {}
    if (!['Business', 'Customer'].includes(role)) {
      return res.status(400).json({ message: 'Role must be Business or Customer.' })
    }

    try {
      const user = await User.findOneAndUpdate(
        { googleId: req.user.sub },
        { $set: { role } },
        { returnDocument: 'after', runValidators: true },
      ).select('googleId email name picture authProvider role onboardingCompleted')

      if (!user) return res.status(404).json({ message: 'User profile was not found.' })
      return res.json({ user })
    } catch (error) {
      return next(error)
    }
  })

  app.get('/api/profile', requireJwt, requireDatabase, async (req, res, next) => {
    try {
      const user = await User.findOne({ googleId: req.user.sub }).select('-preferences').lean()
      if (!user) return res.status(404).json({ message: 'User profile was not found.' })
      return res.json({ profile: user })
    } catch (error) {
      return next(error)
    }
  })

  app.put('/api/profile', requireJwt, requireDatabase, async (req, res, next) => {
    try {
      const user = await User.findOne({ googleId: req.user.sub }).select('role')
      if (!user) return res.status(404).json({ message: 'User profile was not found.' })
      if (!user.role) return res.status(409).json({ message: 'Select an account role before editing your profile.' })

      const { updates, error } = buildProfileUpdates(req.body, user.role)
      if (error) return res.status(400).json({ message: error })

      const updatedUser = await User.findOneAndUpdate(
        { googleId: req.user.sub },
        { $set: updates },
        { returnDocument: 'after', runValidators: true },
      ).select('-preferences')

      return res.json({ profile: updatedUser })
    } catch (error) {
      return next(error)
    }
  })

  app.post('/api/onboarding', requireJwt, requireDatabase, async (req, res, next) => {
    try {
      const user = await User.findOne({ googleId: req.user.sub }).select('role')
      if (!user) return res.status(404).json({ message: 'User profile was not found.' })
      if (!user.role) return res.status(409).json({ message: 'Select an account role before completing onboarding.' })

      const { updates, error } = buildProfileUpdates(req.body, user.role)
      if (error) return res.status(400).json({ message: error })
      const fullName = updates['profile.fullName']
      const location = updates['profile.location']
      if (!fullName || !location) {
        return res.status(400).json({ message: 'Full name and location are required to complete onboarding.' })
      }
      if (user.role === 'Business' && (!updates['profile.businessName'] || !updates['profile.businessCategory'])) {
        return res.status(400).json({ message: 'Business name and category are required for Business onboarding.' })
      }

      const updatedUser = await User.findOneAndUpdate(
        { googleId: req.user.sub },
        { $set: { ...updates, onboardingCompleted: true } },
        { returnDocument: 'after', runValidators: true },
      ).select('-preferences')

      return res.json({ profile: updatedUser })
    } catch (error) {
      return next(error)
    }
  })

  app.get('/api/profiles/:googleId', requireDatabase, async (req, res, next) => {
    try {
      const user = await User.findOneAndUpdate({
        googleId: req.params.googleId,
        'preferences.privacy.showProfile': { $ne: false },
      }, { $inc: { profileViews: 1 } }, { returnDocument: 'after' })
        .select('googleId name picture role profile')
        .lean()
      if (!user) return res.status(404).json({ message: 'Public profile was not found.' })

      const [projects, services] = await Promise.all([
        Project.find({ ownerId: user.googleId, status: 'open' }).sort({ createdAt: -1 }).limit(50).lean(),
        Service.find({ ownerId: user.googleId, status: 'published' }).sort({ createdAt: -1 }).limit(50).lean(),
      ])
      return res.json({
        profile: {
          googleId: user.googleId,
          name: user.profile?.fullName || user.name,
          picture: user.picture,
          role: user.role,
          profile: user.profile,
        },
        projects,
        services,
      })
    } catch (error) {
      return next(error)
    }
  })

  app.get('/api/businesses', requireDatabase, async (req, res, next) => {
    try {
      const filter = {
        role: 'Business',
        'preferences.privacy.showProfile': { $ne: false },
      }
      if (typeof req.query.category === 'string' && req.query.category.trim()) {
        filter['profile.businessCategory'] = new RegExp(escapedPattern(req.query.category.trim()), 'i')
      }
      if (typeof req.query.location === 'string' && req.query.location.trim()) {
        filter['profile.location'] = new RegExp(escapedPattern(req.query.location.trim()), 'i')
      }
      if (typeof req.query.search === 'string' && req.query.search.trim()) {
        const search = new RegExp(escapedPattern(req.query.search.trim()), 'i')
        filter.$or = [
          { 'profile.businessName': search },
          { 'profile.about': search },
          { 'profile.skills': search },
          { 'profile.technologies': search },
        ]
      }

      const businesses = await User.find(filter)
        .select('googleId name picture profile.businessName profile.businessCategory profile.location profile.about profile.skills profile.technologies')
        .sort({ updatedAt: -1 })
        .limit(50)
        .lean()
      return res.json({ businesses })
    } catch (error) {
      return next(error)
    }
  })

  app.get('/api/businesses/:googleId', requireDatabase, async (req, res, next) => {
    try {
      const user = await User.findOneAndUpdate({
        googleId: req.params.googleId,
        role: 'Business',
        'preferences.privacy.showProfile': { $ne: false },
      }, { $inc: { profileViews: 1 } }, { returnDocument: 'after' })
        .select('googleId name picture role profile')
        .lean()
      if (!user) return res.status(404).json({ message: 'Business profile was not found.' })

      return res.json({
        business: {
          googleId: user.googleId,
          name: user.profile?.businessName || user.profile?.fullName || user.name,
          picture: user.picture,
          category: user.profile?.businessCategory || '',
          profile: user.profile,
        },
      })
    } catch (error) {
      return next(error)
    }
  })

  app.get('/api/settings', requireJwt, requireDatabase, async (req, res, next) => {
    try {
      const user = await User.findOne({ googleId: req.user.sub }).select('email name picture preferences').lean()
      if (!user) return res.status(404).json({ message: 'User profile was not found.' })
      return res.json({ settings: { account: { email: user.email, name: user.name, picture: user.picture }, preferences: user.preferences } })
    } catch (error) {
      return next(error)
    }
  })

  app.patch('/api/settings', requireJwt, requireDatabase, async (req, res, next) => {
    const { preferences } = req.body || {}
    if (!preferences || typeof preferences !== 'object' || Array.isArray(preferences)) {
      return res.status(400).json({ message: 'Preferences must be sent as an object.' })
    }

    const updates = {}
    if (preferences.theme !== undefined) {
      if (!['light', 'dark'].includes(preferences.theme)) return res.status(400).json({ message: 'Theme must be light or dark.' })
      updates['preferences.theme'] = preferences.theme
    }
    for (const field of ['email', 'inApp']) {
      if (preferences.notifications?.[field] !== undefined) {
        if (typeof preferences.notifications[field] !== 'boolean') {
          return res.status(400).json({ message: `Notification preference ${field} must be true or false.` })
        }
        updates[`preferences.notifications.${field}`] = preferences.notifications[field]
      }
    }
    if (preferences.privacy?.showProfile !== undefined) {
      if (typeof preferences.privacy.showProfile !== 'boolean') {
        return res.status(400).json({ message: 'Profile visibility must be true or false.' })
      }
      updates['preferences.privacy.showProfile'] = preferences.privacy.showProfile
    }
    if (Object.keys(updates).length === 0) return res.status(400).json({ message: 'No supported preferences were provided.' })

    try {
      const user = await User.findOneAndUpdate(
        { googleId: req.user.sub },
        { $set: updates },
        { returnDocument: 'after', runValidators: true },
      ).select('preferences')
      if (!user) return res.status(404).json({ message: 'User profile was not found.' })
      return res.json({ preferences: user.preferences })
    } catch (error) {
      return next(error)
    }
  })

  app.get('/api/dashboard/summary', requireJwt, requireDatabase, async (req, res, next) => {
    try {
      const user = await User.findOne({ googleId: req.user.sub })
        .select('role profileViews savedServices recentlyViewedServices')
        .lean()
      if (!user) return res.status(404).json({ message: 'User profile was not found.' })
      if (!user.role) return res.status(409).json({ message: 'Select an account role before opening the dashboard.' })

      const [conversations, unreadNotifications] = await Promise.all([
        Conversation.find({ members: req.user.sub }).select('_id').lean(),
        Notification.countDocuments({ recipientId: req.user.sub, readAt: null }),
      ])
      const conversationIds = conversations.map((conversation) => conversation._id)
      const [messageCount, unreadMessages] = await Promise.all([
        Message.countDocuments({ conversationId: { $in: conversationIds }, senderId: { $ne: req.user.sub } }),
        Message.countDocuments({
          conversationId: { $in: conversationIds },
          senderId: { $ne: req.user.sub },
          readBy: { $ne: req.user.sub },
        }),
      ])

      if (user.role === 'Business') {
        const [serviceStats, activeServices] = await Promise.all([
          Service.aggregate([
            { $match: { ownerId: req.user.sub } },
            { $group: { _id: null, totalServices: { $sum: 1 }, serviceViews: { $sum: '$views' } } },
          ]),
          Service.countDocuments({ ownerId: req.user.sub, status: 'published' }),
        ])
        return res.json({
          summary: {
            role: user.role,
            totalServices: serviceStats[0]?.totalServices || 0,
            activeServices,
            serviceViews: serviceStats[0]?.serviceViews || 0,
            profileViews: user.profileViews || 0,
            messages: messageCount,
            unreadMessages,
            unreadNotifications,
          },
        })
      }

      return res.json({
        summary: {
          role: user.role,
          conversations: conversations.length,
          messages: messageCount,
          unreadMessages,
          savedServices: user.savedServices?.length || 0,
          viewedServices: user.recentlyViewedServices?.length || 0,
          unreadNotifications,
        },
      })
    } catch (error) {
      return next(error)
    }
  })
}

module.exports = registerAccountRoutes
