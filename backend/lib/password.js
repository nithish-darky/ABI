const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto')
const { promisify } = require('node:util')

const scryptAsync = promisify(scrypt)
const PASSWORD_HASH_VERSION = 'scrypt-v1'
const PASSWORD_SALT_BYTES = 16
const PASSWORD_KEY_BYTES = 64

async function hashPassword(password) {
  const salt = randomBytes(PASSWORD_SALT_BYTES)
  const key = await scryptAsync(password, salt, PASSWORD_KEY_BYTES)
  return `${PASSWORD_HASH_VERSION}$${salt.toString('hex')}$${key.toString('hex')}`
}

async function verifyPassword(password, encodedHash) {
  if (typeof encodedHash !== 'string') return false
  const [version, saltHex, keyHex, ...extra] = encodedHash.split('$')
  if (
    version !== PASSWORD_HASH_VERSION
    || extra.length
    || !/^[a-f0-9]{32}$/i.test(saltHex || '')
    || !/^[a-f0-9]{128}$/i.test(keyHex || '')
  ) {
    return false
  }

  const expectedKey = Buffer.from(keyHex, 'hex')
  const actualKey = await scryptAsync(password, Buffer.from(saltHex, 'hex'), expectedKey.length)
  return timingSafeEqual(expectedKey, actualKey)
}

module.exports = { hashPassword, verifyPassword }
