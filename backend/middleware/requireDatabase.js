const mongoose = require('mongoose')

function requireDatabase(req, res, next) {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ message: 'Database is unavailable. Try again when the service is connected.' })
  }

  return next()
}

module.exports = requireDatabase
