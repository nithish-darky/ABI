const User = require('../models/User')
const ProfileCover = require('../models/ProfileCover')
const StoredImage = require('../models/StoredImage')
const receiveImage = require('../middleware/imageUpload')
const { isCloudinaryConfigured, uploadImage } = require('../lib/cloudinary')

function responseUser(user) {
  return {
    googleId: user.googleId,
    email: user.email,
    name: user.profile?.fullName || user.name,
    picture: user.picture,
    pictureMetadata: user.pictureMetadata,
    authProvider: user.authProvider || 'google',
    role: user.role,
    onboardingCompleted: user.onboardingCompleted,
    profile: user.profile,
  }
}

async function storeImage(ownerId, scope, file, req) {
  const stored = await StoredImage.create({
    ownerId,
    scope,
    contentType: file.mimetype,
    data: file.buffer,
    bytes: file.size,
  })
  const backendOrigin = process.env.BACKEND_URL || `${req.protocol}://${req.get('host')}`
  return {
    url: new URL(`/api/uploads/images/${stored.id}`, `${backendOrigin.replace(/\/+$/, '')}/`).toString(),
  }
}

function storedImageId(url) {
  if (typeof url !== 'string') return null
  try {
    const parsedUrl = new URL(url)
    const match = parsedUrl.pathname.match(/\/api\/uploads\/images\/([a-f\d]{24})$/i)
    return match?.[1] || null
  } catch {
    return null
  }
}

function registerUploadRoutes(app, { requireJwt, optionalJwt, requireDatabase, uploadLimiter }) {
  app.get('/api/uploads/images/:imageId', requireDatabase, async (req, res, next) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.imageId)) {
      return res.status(400).json({ message: 'Image ID is invalid.' })
    }

    try {
      const image = await StoredImage.findById(req.params.imageId).select('contentType data')
      if (!image) return res.status(404).json({ message: 'Image was not found.' })

      res.set('Content-Type', image.contentType)
      res.set('X-Content-Type-Options', 'nosniff')
      res.set('Cross-Origin-Resource-Policy', 'cross-origin')
      res.set('Cache-Control', 'public, max-age=31536000, immutable')
      return res.send(image.data)
    } catch (error) {
      return next(error)
    }
  })

  app.get('/api/uploads/profile-cover/:googleId', optionalJwt, requireDatabase, async (req, res, next) => {
    try {
      const ownerId = req.params.googleId
      const user = await User.findOne({ googleId: ownerId })
        .select('profile.coverImage preferences.privacy.showProfile')
        .lean()
      if (!user || !user.profile?.coverImage
        || (user.preferences?.privacy?.showProfile === false && req.user?.sub !== ownerId)) {
        return res.status(404).json({ message: 'Profile cover was not found.' })
      }

      const cover = await ProfileCover.findOne({ ownerId })
      if (!cover) return res.status(404).json({ message: 'Profile cover was not found.' })
      res.set('Content-Type', cover.contentType)
      res.set('X-Content-Type-Options', 'nosniff')
      res.set('Cross-Origin-Resource-Policy', 'cross-origin')
      res.set('Cache-Control', req.user?.sub === ownerId ? 'private, max-age=60' : 'public, max-age=300')
      return res.send(cover.data)
    } catch (error) {
      return next(error)
    }
  })

  app.post('/api/uploads/profile-cover', uploadLimiter, requireJwt, requireDatabase, receiveImage, async (req, res, next) => {
    try {
      const existingUser = await User.findOne({ googleId: req.user.sub }).select('_id')
      if (!existingUser) return res.status(404).json({ message: 'User profile was not found.' })

      await ProfileCover.findOneAndUpdate(
        { ownerId: req.user.sub },
        { $set: { contentType: req.file.mimetype, data: req.file.buffer, bytes: req.file.size } },
        { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true },
      )
      const user = await User.findOneAndUpdate(
        { googleId: req.user.sub },
        { $set: { 'profile.coverImage': `/api/uploads/profile-cover/${encodeURIComponent(req.user.sub)}?v=${Date.now()}` } },
        { returnDocument: 'after', runValidators: true },
      ).select('-preferences')

      return res.status(200).json({ user: responseUser(user) })
    } catch (error) {
      return next(error)
    }
  })

  app.delete('/api/uploads/profile-cover', requireJwt, requireDatabase, async (req, res, next) => {
    try {
      const user = await User.findOneAndUpdate(
        { googleId: req.user.sub },
        { $set: { 'profile.coverImage': '' } },
        { returnDocument: 'after', runValidators: true },
      ).select('-preferences')
      if (!user) return res.status(404).json({ message: 'User profile was not found.' })

      await ProfileCover.deleteOne({ ownerId: req.user.sub })
      return res.json({ user: responseUser(user) })
    } catch (error) {
      return next(error)
    }
  })

  app.post('/api/uploads/images', uploadLimiter, requireJwt, requireDatabase, receiveImage, async (req, res, next) => {
    const scope = req.body?.scope || 'general'
    if (!['general', 'project', 'service'].includes(scope)) {
      return res.status(400).json({ message: 'Image scope must be general, project, or service.' })
    }

    try {
      const image = isCloudinaryConfigured()
        ? await uploadImage(req.file.buffer, `freelancer-management/${req.user.sub}/${scope}`)
        : await storeImage(req.user.sub, scope, req.file, req)
      return res.status(201).json({ image })
    } catch (error) {
      if (isCloudinaryConfigured()) {
        console.error('Cloudinary image upload failed:', error.message)
        return res.status(502).json({ message: 'Cloudinary could not store this image. Please try again.' })
      }
      return next(error)
    }
  })

  app.post('/api/uploads/profile-image', uploadLimiter, requireJwt, requireDatabase, receiveImage, async (req, res, next) => {
    let image
    try {
      image = isCloudinaryConfigured()
        ? await uploadImage(req.file.buffer, `freelancer-management/${req.user.sub}/profile`)
        : await storeImage(req.user.sub, 'profile', req.file, req)
    } catch (error) {
      if (isCloudinaryConfigured()) {
        console.error('Cloudinary profile image upload failed:', error.message)
        return res.status(502).json({ message: 'Cloudinary could not store your profile image. Please try again.' })
      }
      return next(error)
    }

    try {
      const existingUser = await User.findOne({ googleId: req.user.sub }).select('picture')
      if (!existingUser) return res.status(404).json({ message: 'User profile was not found.' })

      const user = await User.findOneAndUpdate(
        { googleId: req.user.sub },
        {
          $set: {
            picture: image.url,
            pictureMetadata: image.publicId ? {
              publicId: image.publicId,
              width: image.width,
              height: image.height,
              format: image.format,
              bytes: image.bytes,
            } : null,
          },
        },
        { returnDocument: 'after', runValidators: true },
      )
      if (!user) return res.status(404).json({ message: 'User profile was not found.' })

      const previousImageId = storedImageId(existingUser.picture)
      if (previousImageId) {
        await StoredImage.deleteOne({ _id: previousImageId, ownerId: req.user.sub, scope: 'profile' })
      }

      return res.status(200).json({
        image,
        user: responseUser(user),
      })
    } catch (error) {
      return next(error)
    }
  })
}

module.exports = registerUploadRoutes
