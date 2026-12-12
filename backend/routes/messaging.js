const mongoose = require('mongoose')
const Conversation = require('../models/Conversation')
const Message = require('../models/Message')
const Notification = require('../models/Notification')
const Service = require('../models/Service')
const User = require('../models/User')
const requireRole = require('../middleware/requireRole')

async function ensureRealtimeAdapter(initializeSocketAdapter) {
  try {
    await initializeSocketAdapter()
    return true
  } catch (error) {
    console.error('Socket.IO cross-instance adapter initialization failed:', error.message)
    return false
  }
}

function registerMessagingRoutes(app, {
  requireJwt,
  requireDatabase,
  io,
  onlineUsers,
  initializeSocketAdapter = async () => {},
}) {
  app.get('/api/conversations', requireJwt, requireDatabase, async (req, res, next) => {
    try {
      const conversations = await Conversation.find({ members: req.user.sub })
        .sort({ lastMessageAt: -1 })
        .lean()
      const otherUserIds = conversations
        .map((conversation) => conversation.members.find((member) => member !== req.user.sub))
        .filter(Boolean)
      const users = await User.find({ googleId: { $in: otherUserIds } })
        .select('googleId name picture role profile.fullName profile.businessName')
        .lean()
      const userById = new Map(users.map((user) => [user.googleId, user]))
      const realtimeReady = await ensureRealtimeAdapter(initializeSocketAdapter)
      const onlineByUser = new Map(await Promise.all(
        otherUserIds.map(async (userId) => {
          if (!realtimeReady) return [userId, onlineUsers.has(userId)]
          try {
            const sockets = await io.in(`user:${userId}`).fetchSockets()
            return [userId, sockets.length > 0]
          } catch (error) {
            console.error('Could not check user presence:', error.message)
            return [userId, onlineUsers.has(userId)]
          }
        }),
      ))

      const results = await Promise.all(conversations.map(async (conversation) => {
        const otherUserId = conversation.members.find((member) => member !== req.user.sub)
        const otherUser = userById.get(otherUserId)
        const unreadCount = await Message.countDocuments({
          conversationId: conversation._id,
          senderId: { $ne: req.user.sub },
          readBy: { $ne: req.user.sub },
        })

        return {
          ...conversation,
          unreadCount,
          otherUser: otherUser
            ? {
                googleId: otherUser.googleId,
                name: otherUser.profile?.businessName || otherUser.profile?.fullName || otherUser.name,
                picture: otherUser.picture,
                role: otherUser.role,
                online: onlineByUser.get(otherUserId) || false,
              }
            : null,
        }
      }))
      return res.json({ conversations: results })
    } catch (error) {
      return next(error)
    }
  })

  app.post('/api/conversations', requireJwt, requireDatabase, requireRole('Customer'), async (req, res, next) => {
    const { serviceId } = req.body || {}
    if (typeof serviceId !== 'string' || !mongoose.Types.ObjectId.isValid(serviceId)) {
      return res.status(400).json({ message: 'A valid service ID is required to start a conversation.' })
    }

    try {
      const service = await Service.findOne({ _id: serviceId, status: 'published' })
      if (!service) return res.status(404).json({ message: 'Published service was not found.' })
      if (service.ownerId === req.user.sub) {
        return res.status(400).json({ message: 'You cannot start a conversation with your own business.' })
      }

      const members = [req.user.sub, service.ownerId].sort()
      const conversationKey = `${members.join(':')}:${service.id}`
      let conversation
      try {
        conversation = await Conversation.findOneAndUpdate(
          { conversationKey },
          {
            $setOnInsert: {
              conversationKey,
              members,
              serviceId: service._id,
              serviceContext: {
                title: service.title,
                price: service.price,
                currency: 'INR',
              },
            },
          },
          { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
        )
      } catch (error) {
        if (error.code !== 11000) throw error
        conversation = await Conversation.findOne({ conversationKey })
      }

      return res.status(200).json({ conversation })
    } catch (error) {
      return next(error)
    }
  })

  app.get('/api/conversations/:conversationId/messages', requireJwt, requireDatabase, async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.conversationId)) {
      return res.status(400).json({ message: 'Conversation ID is invalid.' })
    }

    try {
      const conversation = await Conversation.findOne({
        _id: req.params.conversationId,
        members: req.user.sub,
      })
      if (!conversation) return res.status(404).json({ message: 'Conversation was not found.' })

      const messages = await Message.find({ conversationId: conversation._id })
        .sort({ createdAt: -1 })
        .limit(100)
        .lean()
      const readResult = await Message.updateMany(
        { conversationId: conversation._id, senderId: { $ne: req.user.sub }, readBy: { $ne: req.user.sub } },
        { $addToSet: { readBy: req.user.sub } },
      )
      if (readResult.modifiedCount > 0) {
        if (await ensureRealtimeAdapter(initializeSocketAdapter)) {
          io.to(`conversation:${conversation.id}`).emit('conversation:read', {
            conversationId: conversation.id,
            readerId: req.user.sub,
          })
        }
      }

      return res.json({ messages: messages.reverse(), conversation })
    } catch (error) {
      return next(error)
    }
  })

  app.post('/api/conversations/:conversationId/messages', requireJwt, requireDatabase, async (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.conversationId)) {
      return res.status(400).json({ message: 'Conversation ID is invalid.' })
    }

    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : ''
    const attachments = req.body?.attachments ?? []
    const wordCount = text ? text.split(/\s+/u).length : 0
    if (wordCount > 100) return res.status(400).json({ message: 'Message must be 100 words or fewer.' })
    if (text.length > 5000) return res.status(400).json({ message: 'Message must be 5,000 characters or fewer.' })
    if (!Array.isArray(attachments) || attachments.length > 5) {
      return res.status(400).json({ message: 'A message can include up to five attachment links.' })
    }
    if (!text && attachments.length === 0) return res.status(400).json({ message: 'Message text or an attachment is required.' })

    const cleanAttachments = []
    for (const attachment of attachments) {
      if (!attachment || typeof attachment.url !== 'string') {
        return res.status(400).json({ message: 'Each attachment must include a URL.' })
      }
      try {
        const url = new URL(attachment.url)
        if (!['http:', 'https:'].includes(url.protocol)) return res.status(400).json({ message: 'Attachment links must use HTTP or HTTPS.' })
      } catch {
        return res.status(400).json({ message: 'Attachment links must be valid HTTP or HTTPS URLs.' })
      }
      cleanAttachments.push({
        url: attachment.url,
        name: typeof attachment.name === 'string' ? attachment.name.slice(0, 200) : '',
      })
    }

    try {
      const conversation = await Conversation.findOne({
        _id: req.params.conversationId,
        members: req.user.sub,
      })
      if (!conversation) return res.status(404).json({ message: 'Conversation was not found.' })

      const isFirstMessage = !(await Message.exists({ conversationId: conversation._id }))
      const message = await Message.create({
        conversationId: conversation._id,
        senderId: req.user.sub,
        text,
        attachments: cleanAttachments,
        readBy: [req.user.sub],
      })
      const preview = text || 'Attachment'
      conversation.lastMessage = preview.slice(0, 180)
      conversation.lastMessageAt = message.createdAt
      await conversation.save()

      const recipients = conversation.members.filter((member) => member !== req.user.sub)
      const notifications = await Notification.create(recipients.map((recipientId) => ({
        recipientId,
        type: isFirstMessage && conversation.serviceId ? 'service' : 'message',
        title: isFirstMessage && conversation.serviceId ? 'New service enquiry' : 'New message',
        body: isFirstMessage && conversation.serviceContext?.title
          ? `${conversation.serviceContext.title}: ${preview}`.slice(0, 500)
          : preview.slice(0, 500),
        resourceType: 'conversation',
        resourceId: conversation.id,
      })))
      const responseMessage = message.toObject()
      if (await ensureRealtimeAdapter(initializeSocketAdapter)) {
        notifications.forEach((notification) => {
          io.to(`user:${notification.recipientId}`).emit('notification:new', notification.toObject())
        })
        io.to(`conversation:${conversation.id}`).emit('message:new', responseMessage)
        io.to(`conversation:${conversation.id}`).emit('conversation:updated', {
          conversationId: conversation.id,
          lastMessage: conversation.lastMessage,
          lastMessageAt: conversation.lastMessageAt,
        })
      }
      return res.status(201).json({ message: responseMessage })
    } catch (error) {
      return next(error)
    }
  })
}

function attachSocketHandlers(io, { jwtSecret, onlineUsers, initializeSocketAdapter = async () => {} }) {
  async function notifyConversationMembers(userId, online) {
    const conversations = await Conversation.find({ members: userId }).select('members').lean()
    const otherMembers = new Set(
      conversations.flatMap((conversation) => conversation.members.filter((member) => member !== userId)),
    )
    for (const memberId of otherMembers) {
      io.to(`user:${memberId}`).emit('presence:update', { userId, online })
    }
  }

  io.use(async (socket, next) => {
    const token = socket.handshake.auth?.token
    if (typeof token !== 'string') return next(new Error('Authentication required.'))

    try {
      socket.user = require('jsonwebtoken').verify(token, jwtSecret, { issuer: 'freelancer-management-platform' })
    } catch {
      return next(new Error('The session is invalid or expired.'))
    }

    try {
      await initializeSocketAdapter()
      return next()
    } catch (error) {
      console.error('Could not initialize real-time messaging:', error.message)
      return next(new Error('Real-time messaging is temporarily unavailable.'))
    }
  })

  io.on('connection', (socket) => {
    const userId = socket.user.sub
    socket.join(`user:${userId}`)
    onlineUsers.add(userId)
    notifyConversationMembers(userId, true).catch((error) => {
      console.error('Could not broadcast user presence:', error.message)
    })

    socket.on('conversation:join', async (conversationId, acknowledge) => {
      const respond = typeof acknowledge === 'function' ? acknowledge : () => {}
      if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        return respond({ error: 'Conversation ID is invalid.' })
      }

      try {
        const isMember = await Conversation.exists({ _id: conversationId, members: userId })
        if (!isMember) return respond({ error: 'Conversation was not found.' })
        socket.join(`conversation:${conversationId}`)
        return respond({ joined: true })
      } catch {
        return respond({ error: 'Could not join the conversation.' })
      }
    })

    socket.on('conversation:typing', async ({ conversationId, typing } = {}) => {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) return

      try {
        const isMember = await Conversation.exists({ _id: conversationId, members: userId })
        if (isMember) {
          socket.to(`conversation:${conversationId}`).emit('conversation:typing', {
            conversationId,
            userId,
            typing: Boolean(typing),
          })
        }
      } catch {
        socket.emit('conversation:error', { message: 'Could not update typing status.' })
      }
    })

    socket.on('disconnect', async () => {
      try {
        const remainingSockets = await io.in(`user:${userId}`).fetchSockets()
        const online = remainingSockets.length > 0
        if (online) onlineUsers.add(userId)
        else onlineUsers.delete(userId)
        await notifyConversationMembers(userId, online)
      } catch (error) {
        console.error('Could not broadcast user presence:', error.message)
      }
    })
  })
}

module.exports = { registerMessagingRoutes, attachSocketHandlers }
