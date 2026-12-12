const mongoose = require('mongoose')

let connectionPromise

function getMongoUri() {
  return process.env.MONGO_URI || process.env.MONGODB_URI
}

function getMongoUriVariableName() {
  if (process.env.MONGO_URI) return 'MONGO_URI'
  if (process.env.MONGODB_URI) return 'MONGODB_URI'
  return null
}

function connectToMongo() {
  const mongoUri = getMongoUri()
  if (!mongoUri) {
    const error = new Error('MONGO_URI or MONGODB_URI is not configured.')
    error.code = 'MONGO_URI_MISSING'
    return Promise.reject(error)
  }

  if (mongoose.connection.readyState === 1) {
    return Promise.resolve(mongoose.connection)
  }

  if (connectionPromise) return connectionPromise

  connectionPromise = mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  }).then(() => {
    console.log(`MongoDB connection established using ${getMongoUriVariableName()}.`)
    connectionPromise = null
    return mongoose.connection
  }).catch((error) => {
    connectionPromise = null
    throw error
  })

  return connectionPromise
}

module.exports = { connectToMongo, getMongoUri, getMongoUriVariableName }
