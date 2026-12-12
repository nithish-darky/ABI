const { randomUUID } = require('node:crypto')
const jwt = require('jsonwebtoken')
const User = require('../models/User')
const { hashPassword, verifyPassword } = require('../lib/password')

const TOKEN_ISSUER = 'freelancer-management-platform'
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : ''
}

function authResponse(user, jwtSecret) {
  const responseUser = {
    googleId: user.googleId,
    email: user.email,
    name: user.profile?.fullName || user.name,
    picture: user.picture || '',
    pictureMetadata: user.pictureMetadata || null,
    authProvider: user.authProvider || 'password',
    role: user.role || null,
    onboardingCompleted: Boolean(user.onboardingCompleted),
    profile: user.profile || {},
  }
  const token = jwt.sign({
    sub: responseUser.googleId,
    email: responseUser.email,
    name: responseUser.name,
    picture: responseUser.picture,
  }, jwtSecret, { expiresIn: '7d', issuer: TOKEN_ISSUER })

  return { token, user: responseUser }
}

function registerPasswordAuthRoutes(app, { requireDatabase, authLimiter, jwtSecret }) {
  app.post('/api/auth/register', authLimiter, requireDatabase, async (req, res, next) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
    const email = normalizeEmail(req.body?.email)
    const password = req.body?.password
    if (!name || name.length > 100) {
      return res.status(400).json({ message: 'Name is required and must be 100 characters or fewer.' })
    }
    if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: 'Enter a valid email address.' })
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      return res.status(400).json({ message: 'Password must be between 8 and 128 characters.' })
    }

    try {
      const existingUser = await User.findOne({ email }).select('_id').lean()
      if (existingUser) {
        return res.status(409).json({ message: 'This email already belongs to an account. Contact support to migrate an existing account.' })
      }

      const user = await User.create({
        googleId: `local_${randomUUID()}`,
        email,
        loginEmail: email,
        name,
        authProvider: 'password',
        passwordHash: await hashPassword(password),
        profile: { fullName: name },
      })
      return res.status(201).json(authResponse(user, jwtSecret))
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({ message: 'This email already belongs to an account.' })
      }
      return next(error)
    }
  })

  app.post('/api/auth/login', authLimiter, requireDatabase, async (req, res, next) => {
    const email = normalizeEmail(req.body?.email)
    const password = req.body?.password
    if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)
      || typeof password !== 'string' || password.length === 0 || password.length > 128) {
      return res.status(400).json({ message: 'Enter a valid email address and password.' })
    }

    try {
      const user = await User.findOne({ loginEmail: email }).select('+passwordHash')
      if (!user?.passwordHash) {
        await hashPassword(password)
        return res.status(401).json({ message: 'Email or password is incorrect.' })
      }
      if (!await verifyPassword(password, user.passwordHash)) {
        return res.status(401).json({ message: 'Email or password is incorrect.' })
      }

      return res.json(authResponse(user, jwtSecret))
    } catch (error) {
      return next(error)
    }
  })
}

module.exports = registerPasswordAuthRoutes
