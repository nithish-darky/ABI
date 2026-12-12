const { connectToMongo } = require('../lib/mongoConnection')

async function requireDatabase(req, res, next) {
  try {
    await connectToMongo()
    return next()
  } catch (error) {
    console.error('MongoDB connection unavailable for API request:', error.message)
    return res.status(503).json({
      message: 'Database is unavailable. Try again when the service is connected.',
    })
  }
}

module.exports = requireDatabase
