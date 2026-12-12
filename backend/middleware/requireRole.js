const User = require('../models/User')

function requireRole(role) {
  return async (req, res, next) => {
    try {
      const user = await User.findOne({ googleId: req.user.sub }).select('role')
      if (!user || user.role !== role) {
        return res.status(403).json({ message: `${role} role is required for this action.` })
      }

      req.account = user
      return next()
    } catch (error) {
      return next(error)
    }
  }
}

module.exports = requireRole
