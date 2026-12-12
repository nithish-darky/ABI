const mongoose = require('mongoose')
const { createAdapter } = require('@socket.io/mongo-adapter')
const { connectToMongo } = require('./mongoConnection')

const adapterInitializations = new WeakMap()

function initializeMongoSocketAdapter(io) {
  const existingInitialization = adapterInitializations.get(io)
  if (existingInitialization) return existingInitialization

  const initialization = (async () => {
    await connectToMongo()
    const collection = mongoose.connection.db.collection('socket.io-adapter-events')
    await collection.createIndex({ createdAt: 1 }, { expireAfterSeconds: 3600 })
    io.adapter(createAdapter(collection, { addCreatedAtField: true }))
  })()

  adapterInitializations.set(io, initialization)
  return initialization.catch((error) => {
    adapterInitializations.delete(io)
    throw error
  })
}

module.exports = initializeMongoSocketAdapter
