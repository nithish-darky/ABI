const multer = require('multer')

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter(req, file, callback) {
    if (!allowedTypes.has(file.mimetype)) {
      const error = new Error('Only JPEG, PNG, and WebP images are supported.')
      error.code = 'UNSUPPORTED_IMAGE_TYPE'
      return callback(error)
    }
    return callback(null, true)
  },
})

function isValidImageBuffer(file) {
  const buffer = file.buffer
  if (file.mimetype === 'image/jpeg') {
    return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }
  if (file.mimetype === 'image/png') {
    return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  }
  if (file.mimetype === 'image/webp') {
    return buffer.length >= 12
      && buffer.toString('ascii', 0, 4) === 'RIFF'
      && buffer.toString('ascii', 8, 12) === 'WEBP'
  }
  return false
}

function receiveImage(req, res, next) {
  imageUpload.single('image')(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ message: 'Image must be 5 MB or smaller.' })
    }
    if (error?.code === 'UNSUPPORTED_IMAGE_TYPE') {
      return res.status(415).json({ message: error.message })
    }
    if (error) return next(error)
    if (!req.file) return res.status(400).json({ message: 'Choose an image to upload.' })
    if (!isValidImageBuffer(req.file)) {
      return res.status(400).json({ message: 'The uploaded file is not a valid JPEG, PNG, or WebP image.' })
    }
    return next()
  })
}

module.exports = receiveImage
