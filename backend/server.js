const path = require('node:path')
const dns = require('node:dns')

// MongoDB DNS resolution fix
if (process.env.VERCEL !== '1') {
  dns.setServers(['8.8.8.8', '1.1.1.1'])
}

require('dotenv').config({ path: path.join(__dirname, '.env') })

const { createServer } = require('node:http')
const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const { rateLimit } = require('express-rate-limit')
const morgan = require('morgan')
const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')
const { Server } = require('socket.io')
const requireDatabase = require('./middleware/requireDatabase')
const { connectToMongo, getMongoUri } = require('./lib/mongoConnection')
const initializeMongoSocketAdapter = require('./lib/mongoSocketAdapter')
const registerPasswordAuthRoutes = require('./routes/auth')
const registerAccountRoutes = require('./routes/account')
const registerProjectRoutes = require('./routes/projects')
const { registerServiceRoutes } = require('./routes/services')
const registerSavedServiceRoutes = require('./routes/savedServices')
const { registerMessagingRoutes, attachSocketHandlers } = require('./routes/messaging')
const registerNotificationRoutes = require('./routes/notifications')
const registerSupportRoutes = require('./routes/support')
const registerUploadRoutes = require('./routes/uploads')
const { isCloudinaryConfigured } = require('./lib/cloudinary')

const app = express()

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Abirami Backend Running"
  })
})

const port = Number(process.env.PORT || 5000)
const mongoUri = getMongoUri()
const jwtSecret = process.env.JWT_SECRET
const frontendOrigin = process.env.FRONTEND_URL || 'http://localhost:4444'
const frontendOrigins = [
  frontendOrigin,
  'http://localhost:4444',
  'https://abi-nithishkumar3.vercel.app',
  'https://abi-tau-five.vercel.app',
]
const backendOrigin = process.env.BACKEND_URL || `http://localhost:${port}`
const backendUrl = new URL(backendOrigin)
const websocketOrigin = `${backendUrl.protocol === 'https:' ? 'wss:' : 'ws:'}//${backendUrl.host}`
const httpServer = createServer(app)
app.locals.httpServer = httpServer
const onlineUsers = new Set()

const securityDirectives = {
  ...helmet.contentSecurityPolicy.getDefaultDirectives(),
  'script-src': ["'self'", "'unsafe-inline'", 'https://accounts.google.com'],
  'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
  'style-src-attr': ["'unsafe-inline'"],
  'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
  'img-src': ["'self'", 'data:', 'blob:', backendOrigin, 'https:'],
  'connect-src': ["'self'", backendOrigin, websocketOrigin, 'https://accounts.google.com', 'https://oauth2.googleapis.com', 'https://www.googleapis.com'],
  'frame-src': ["'self'", 'https://accounts.google.com'],
}

if (
  process.env.NODE_ENV !== 'production'
  || ['localhost', '127.0.0.1'].includes(backendUrl.hostname)
) {
  delete securityDirectives['upgrade-insecure-requests']
}

const io = new Server(httpServer, {
  path: process.env.VERCEL === '1' ? '/api/socket-io/socket.io' : '/socket.io',
  cors: {
    origin: frontendOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  allowRequest: (request, callback) => {
    const origin = request.headers.origin
    callback(null, !origin || frontendOrigins.includes(origin))
  },
})
const initializeSocketAdapter = process.env.VERCEL === '1'
  ? () => initializeMongoSocketAdapter(io)
  : async () => {}

app.disable('x-powered-by')

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: securityDirectives,
  },
}))

app.use(cors({
  origin: frontendOrigins,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
}))

app.use(express.json({ limit: '1mb' }))
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'))

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})

const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
})

function requireJwt(req, res, next) {
  if (!jwtSecret || jwtSecret.length < 32) {
    return res.status(503).json({
      message: 'Authentication is unavailable until a strong JWT_SECRET is configured.',
    })
  }

  const authorization = req.headers.authorization

  if (!authorization?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required.' })
  }

  try {
    req.user = jwt.verify(authorization.slice(7), jwtSecret, {
      issuer: 'freelancer-management-platform',
    })

    return next()
  } catch {
    return res.status(401).json({ message: 'The session is invalid or expired.' })
  }
}

function optionalJwt(req, res, next) {
  if (!jwtSecret || jwtSecret.length < 32) {
    return res.status(503).json({
      message: 'Authentication is unavailable until a strong JWT_SECRET is configured.',
    })
  }

  const authorization = req.headers.authorization

  if (!authorization) return next()

  if (!authorization.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Authorization header must use Bearer token format.',
    })
  }

  try {
    req.user = jwt.verify(authorization.slice(7), jwtSecret, {
      issuer: 'freelancer-management-platform',
    })

    return next()
  } catch {
    return res.status(401).json({ message: 'The session is invalid or expired.' })
  }
}

app.get('/api/health', async (req, res) => {
  try {
    await connectToMongo()
    return res.json({
      status: 'ok',
      jwtConfigured: Boolean(jwtSecret && jwtSecret.length >= 32),
      cloudinaryConfigured: isCloudinaryConfigured(),
      databaseConnected: mongoose.connection.readyState === 1,
    })
  } catch (error) {
    console.error('MongoDB health check failed:', error.message)
    return res.status(503).json({
      status: 'error',
      jwtConfigured: Boolean(jwtSecret && jwtSecret.length >= 32),
      cloudinaryConfigured: isCloudinaryConfigured(),
      databaseConnected: false,
    })
  }
})

app.use('/api', apiLimiter)

registerPasswordAuthRoutes(app, {
  requireDatabase,
  authLimiter,
  jwtSecret,
})

app.post('/api/auth/logout', requireJwt, (req, res) => {
  res.json({ message: 'Logout successful.' })
})

registerAccountRoutes(app, { requireJwt, requireDatabase })
registerProjectRoutes(app, { requireJwt, requireDatabase })
registerServiceRoutes(app, { requireJwt, optionalJwt, requireDatabase, io })
registerSavedServiceRoutes(app, { requireJwt, requireDatabase })
registerMessagingRoutes(app, {
  requireJwt,
  requireDatabase,
  io,
  onlineUsers,
  initializeSocketAdapter,
})
registerNotificationRoutes(app, { requireJwt, requireDatabase })
registerSupportRoutes(app, { requireJwt, requireDatabase })
registerUploadRoutes(app, { requireJwt, optionalJwt, requireDatabase, uploadLimiter })

attachSocketHandlers(io, { jwtSecret, onlineUsers, initializeSocketAdapter })

app.use((error, req, res, next) => {
  console.error('API request failed:', error)

  if (res.headersSent) return next(error)

  if (error?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      message: 'Uploaded file exceeds the allowed size.',
    })
  }

  if (error?.code === 'UNSUPPORTED_IMAGE_TYPE') {
    return res.status(415).json({ message: error.message })
  }

  if (error?.code === 'LIMIT_UNEXPECTED_FILE') {
    return res.status(400).json({
      message: 'Only one image can be uploaded at a time.',
    })
  }

  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({
      message: 'Request body contains invalid JSON.',
    })
  }

  if (error?.name === 'ValidationError' || error?.name === 'CastError') {
    return res.status(400).json({ message: 'Request data is invalid.' })
  }

  if (error?.code === 11000) {
    return res.status(409).json({
      message: 'A record with the same unique value already exists.',
    })
  }

  return res.status(500).json({
    message: 'An unexpected server error occurred.',
  })
})

app.use((req, res) => {
  res.status(404).json({ message: 'API route not found.' })
})

async function startServer() {
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.')
  }

  if (mongoUri) {
    await connectToMongo()
  } else {
    console.warn('MONGO_URI or MONGODB_URI is not configured. Project endpoints are unavailable.')
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Backend listening on http://localhost:${port}`)
    console.log(`Frontend origin: ${frontendOrigin}`)
  })
}

mongoose.connection.on('error', (error) => {
  console.error('MongoDB connection error:', error.message)
})

module.exports = app

if (require.main === module && process.env.VERCEL !== '1') {
  startServer().catch((error) => {
    console.error('MongoDB connection failed; backend did not start:', error.message)
    process.exitCode = 1
  })
}
