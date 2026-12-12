const cloudinary = require('cloudinary').v2

function isCloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME
    && process.env.CLOUDINARY_API_KEY
    && process.env.CLOUDINARY_API_SECRET,
  )
}

function uploadImage(buffer, folder) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  })

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      folder,
      resource_type: 'image',
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      transformation: [{ width: 2400, height: 2400, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
    }, (error, result) => {
      if (error) return reject(error)
      if (!result?.secure_url || !result.public_id) {
        return reject(new Error('Cloudinary returned incomplete image details.'))
      }
      return resolve({
        url: result.secure_url,
        publicId: result.public_id,
        width: result.width,
        height: result.height,
        format: result.format,
        bytes: result.bytes,
      })
    })
    stream.end(buffer)
  })
}

function belongsToUser(publicId, userId) {
  return typeof publicId === 'string'
    && publicId.startsWith(`freelancer-management/${userId}/`)
}

function isCloudinaryImageUrl(url) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME
  return Boolean(
    cloudName
    && typeof url === 'string'
    && url.startsWith(`https://res.cloudinary.com/${cloudName}/image/upload/`),
  )
}

module.exports = { belongsToUser, isCloudinaryConfigured, isCloudinaryImageUrl, uploadImage }
