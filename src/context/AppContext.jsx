import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { toast } from 'sonner'
import { AppContext } from './appContext'
import { API_TOKEN_KEY, API_URL, api, getApiError } from './api'

const LEGACY_STORAGE_KEY = 'freelanceflow-demo-v1'
const DEFAULT_PROJECT_IMAGE = 'https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1000&q=85'

function createEmptyStore() {
  let theme = 'light'

  try {
    const saved = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || '{}')
    if (['light', 'dark'].includes(saved.settings?.theme)) theme = saved.settings.theme
  } catch (error) {
    console.error('Unable to read the saved appearance preference.', error)
  }

  return {
    session: null,
    users: [],
    services: [],
    projects: [],
    conversations: [],
    notifications: [],
    unreadNotificationCount: 0,
    savedServices: [],
    recentlyViewed: [],
    supportTickets: [],
    profile: null,
    summary: null,
    settings: { theme, emailNotifications: true, inAppNotifications: true, showProfile: true },
  }
}

function reportError(action, error) {
  toast.error(`${action}: ${getApiError(error)}`)
}

function mapUser(raw) {
  const profile = raw.profile?.profile || raw.profile || {}
  const coverImage = profile.coverImage || ''
  return {
    id: raw.googleId,
    googleSub: raw.googleId,
    name: profile.fullName || raw.name || raw.email || 'User',
    email: raw.email || '',
    avatar: raw.picture || '',
    authProvider: raw.authProvider || 'google',
    coverImage: coverImage.startsWith('/api/') ? `${API_URL}${coverImage}` : coverImage,
    pictureMetadata: raw.pictureMetadata || null,
    role: raw.role || null,
    onboardingCompleted: Boolean(raw.onboardingCompleted),
    businessName: profile.businessName || '',
    category: profile.businessCategory || '',
    location: profile.location || '',
    about: profile.about || '',
    skills: profile.skills || [],
    technologies: profile.technologies || [],
    experience: profile.experience || '',
    portfolio: profile.portfolio || [],
    interestedServices: profile.interestedServices || [],
    preferredTechnologies: profile.preferredTechnologies || [],
    budgetRange: profile.budgetRange || { min: null, max: null },
    requirements: profile.requirements || '',
    website: profile.website || '',
    rating: raw.rating || 0,
    reviews: raw.reviews || 0,
  }
}

function mapBusiness(raw) {
  return mapUser({
    ...raw,
    role: 'Business',
    profile: {
      businessName: raw.profile?.businessName,
      businessCategory: raw.profile?.businessCategory,
      location: raw.profile?.location,
      about: raw.profile?.about,
      skills: raw.profile?.skills,
      technologies: raw.profile?.technologies,
      coverImage: raw.profile?.coverImage,
    },
  })
}

function mapService(raw) {
  const business = raw.business
  return {
    ...raw,
    id: String(raw._id || raw.id),
    businessId: raw.ownerId || raw.businessId,
    currency: 'INR',
    status: ({ published: 'Active', draft: 'Draft', unpublished: 'Unpublished' })[raw.status] || raw.status,
    image: raw.images?.[0] || raw.image || '',
    rating: raw.rating || 0,
    reviews: raw.reviews || 0,
    ...(business && {
      business: {
        id: business.googleId,
        name: business.name,
        avatar: business.picture,
        role: 'Business',
        businessName: business.name,
        category: business.category || '',
        location: business.location || '',
      },
    }),
  }
}

function mapProject(raw) {
  return {
    ...raw,
    id: String(raw._id || raw.id),
    ownerId: raw.ownerId,
    technologies: raw.technologies || [],
    image: raw.image || DEFAULT_PROJECT_IMAGE,
  }
}

function formatTime(value) {
  if (!value) return ''
  return new Date(value).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

function mapMessage(raw, userId) {
  return {
    ...raw,
    id: String(raw._id || raw.id),
    conversationId: String(raw.conversationId),
    from: raw.senderId === userId ? 'me' : 'them',
    time: formatTime(raw.createdAt),
    read: (raw.readBy || []).some((readerId) => readerId !== raw.senderId),
  }
}

function mapConversation(raw, userId, previous = []) {
  const otherUserId = raw.members?.find((memberId) => memberId !== userId)
  const otherUser = raw.otherUser || {}
  const existing = previous.find((item) => item.id === String(raw._id || raw.id))
  const serviceId = raw.serviceId?._id || raw.serviceId
  return {
    ...raw,
    id: String(raw._id || raw.id),
    participantId: otherUserId || raw.participantId,
    participantName: otherUser.name || raw.participantName || 'Freelancer',
    avatar: otherUser.picture || raw.avatar || '',
    online: Boolean(otherUser.online ?? raw.online),
    serviceId: serviceId ? String(serviceId) : '',
    serviceTitle: raw.serviceContext?.title || raw.serviceTitle || '',
    lastMessage: raw.lastMessage || 'Start a conversation',
    unread: raw.unreadCount ?? raw.unread ?? 0,
    messages: existing?.messages || raw.messages || [],
  }
}

function mapNotification(raw) {
  return {
    ...raw,
    id: String(raw._id || raw.id),
    read: Boolean(raw.readAt || raw.read),
    time: raw.createdAt ? new Date(raw.createdAt).toLocaleString() : raw.time || '',
  }
}

function mapTicket(raw) {
  return { ...raw, id: String(raw._id || raw.id) }
}

function profilePayload(input) {
  const aliases = { name: 'fullName', category: 'businessCategory' }
  const allowed = new Set([
    'fullName', 'location', 'about', 'businessName', 'businessCategory', 'skills',
    'technologies', 'experience', 'portfolio', 'interestedServices',
    'preferredTechnologies', 'budgetRange', 'requirements', 'website',
  ])
  return Object.fromEntries(Object.entries(input).flatMap(([key, value]) => {
    const field = aliases[key] || key
    return allowed.has(field) ? [[field, value]] : []
  }))
}

function servicePayload(service) {
  const status = ({ Active: 'published', Draft: 'draft', Unpublished: 'unpublished' })[service.status] || service.status
  return {
    title: service.title,
    category: service.category,
    shortDescription: service.shortDescription || service.description?.slice(0, 260),
    description: service.description,
    images: service.image ? [service.image] : service.images || [],
    imageMetadata: service.imageMetadata || null,
    included: service.included || [],
    technologies: service.technologies || [],
    requirements: service.requirements || '',
    additionalInfo: service.additionalInfo || '',
    price: Number(service.price),
    currency: 'INR',
    deliveryDays: Number(service.deliveryDays),
    status,
  }
}

function projectPayload(project) {
  return {
    title: project.title,
    description: project.description,
    budget: project.budget === '' || project.budget === undefined ? null : Number(project.budget),
    category: project.category || '',
    type: project.type || '',
    technologies: Array.isArray(project.technologies) ? project.technologies : [],
    role: project.role || '',
    image: project.image || '',
    imageMetadata: project.imageMetadata || null,
    liveUrl: project.liveUrl || '',
    githubUrl: project.githubUrl || '',
  }
}

function upsertUser(users, user) {
  const existing = users.find((item) => item.id === user.id)
  return [
    ...users.filter((item) => item.id !== user.id),
    {
      ...user,
      onboardingCompleted: Boolean(user.onboardingCompleted || existing?.onboardingCompleted),
    },
  ]
}

function updateConversationMessage(conversations, rawMessage, userId) {
  const message = mapMessage(rawMessage, userId)
  return conversations.map((conversation) => {
    if (conversation.id !== message.conversationId) return conversation
    if (conversation.messages.some((item) => item.id === message.id)) return conversation
    return {
      ...conversation,
      lastMessage: message.text || 'Attachment',
      messages: [...conversation.messages, message],
      unread: message.from === 'them' ? conversation.unread + 1 : conversation.unread,
    }
  })
}

export function AppProvider({ children }) {
  const [store, setStore] = useState(createEmptyStore)
  const [authToken, setAuthToken] = useState(() => localStorage.getItem(API_TOKEN_KEY))
  const [authLoading, setAuthLoading] = useState(Boolean(localStorage.getItem(API_TOKEN_KEY)))
  const socketRef = useRef(null)
  const conversationsRef = useRef([])
  const workspaceKeyRef = useRef('')

  const currentUser = useMemo(
    () => store.users.find((user) => user.id === store.session?.userId) || null,
    [store.users, store.session],
  )
  const currentUserId = currentUser?.id
  const currentUserRole = currentUser?.role

  useEffect(() => {
    conversationsRef.current = store.conversations
  }, [store.conversations])

  const loadPublicData = useCallback(async (isActive = () => true) => {
    const [servicesResult, businessesResult] = await Promise.allSettled([
      api.get('/services', { params: { limit: 50 } }),
      api.get('/businesses'),
    ])
    const services = servicesResult.status === 'fulfilled'
      ? servicesResult.value.data.services.map(mapService)
      : []
    const businesses = businessesResult.status === 'fulfilled'
      ? businessesResult.value.data.businesses.map(mapBusiness)
      : []

    if (servicesResult.status === 'rejected') reportError('Could not load services', servicesResult.reason)
    if (businessesResult.status === 'rejected') reportError('Could not load businesses', businessesResult.reason)
    if (!isActive()) return

    const knownBusinessIds = new Set(businesses.map((user) => user.id))
    const serviceBusinesses = services
      .map((service) => service.business)
      .filter((user) => user && !knownBusinessIds.has(user.id))
    setStore((current) => ({
      ...current,
      services,
      users: [...businesses, ...serviceBusinesses].reduce((users, user) => upsertUser(users, user), []),
    }))
  }, [])

  const updateProject = useCallback(async (id, project) => {
    try {
      const { data } = await api.put(`/projects/${id}`, projectPayload(project))
      const updated = mapProject(data.project)
      setStore((current) => ({
        ...current,
        projects: current.projects.map((item) => item.id === id ? updated : item),
      }))
      return updated
    } catch (error) {
      reportError('Could not update project', error)
      return null
    }
  }, [])

  const deleteProject = useCallback(async (id) => {
    try {
      await api.delete(`/projects/${id}`)
      setStore((current) => ({
        ...current,
        projects: current.projects.filter((project) => project.id !== id),
      }))
      return true
    } catch (error) {
      reportError('Could not delete project', error)
      return false
    }
  }, [])

  const loadWorkspace = useCallback(async (user) => {
    if (!user.role) return

    const requests = [
      api.get('/services', { params: { limit: 50 } }),
      api.get('/businesses'),
      api.get('/projects', { params: user.role === 'Business' ? { scope: 'mine' } : { scope: 'open' } }),
      api.get('/conversations'),
      api.get('/notifications', { params: { limit: 50 } }),
      api.get('/settings'),
      api.get('/support/tickets'),
      user.role === 'Business'
        ? api.get('/my/services')
        : user.role === 'Customer'
          ? api.get('/saved-services')
          : Promise.resolve({ data: { services: [] } }),
      api.get('/dashboard/summary'),
    ]
    const results = await Promise.allSettled(requests)
    const readResult = (index, action) => {
      const result = results[index]
      if (result.status === 'rejected') {
        reportError(action, result.reason)
        return null
      }
      return result.value.data
    }

    const publicServices = readResult(0, 'Could not load services')
    const businesses = readResult(1, 'Could not load businesses')
    const projects = readResult(2, 'Could not load projects')
    const conversations = readResult(3, 'Could not load conversations')
    const notifications = readResult(4, 'Could not load notifications')
    const settings = readResult(5, 'Could not load settings')
    const tickets = readResult(6, 'Could not load support tickets')
    const roleData = readResult(7, user.role === 'Business' ? 'Could not load your services' : 'Could not load saved services')
    const summary = readResult(8, 'Could not load dashboard summary')

    setStore((current) => {
      const allServices = [
        ...(publicServices?.services || []),
        ...(user.role === 'Business' ? roleData?.services || [] : []),
      ].map(mapService)
      const uniqueServices = [...new Map(allServices.map((service) => [service.id, service])).values()]
      const mappedBusinesses = (businesses?.businesses || [])
        .map(mapBusiness)
        .filter((business) => business.id !== user.googleId)
      const knownBusinessIds = new Set([user.googleId, ...mappedBusinesses.map((business) => business.id)])
      const serviceBusinesses = uniqueServices
        .map((service) => service.business)
        .filter((business) => business && !knownBusinessIds.has(business.id))
      const mappedUser = current.users.find((item) => item.id === user.googleId) || mapUser(user)
      const mappedConversations = (conversations?.conversations || [])
        .map((conversation) => mapConversation(conversation, user.googleId, current.conversations))
      const savedServices = user.role === 'Customer'
        ? (roleData?.services || []).map((service) => String(service._id || service.id))
        : current.savedServices

      return {
        ...current,
        users: [mappedUser, ...mappedBusinesses, ...serviceBusinesses]
          .reduce((users, item) => upsertUser(users, item), []),
        services: uniqueServices,
        projects: (projects?.projects || []).map(mapProject),
        conversations: mappedConversations,
        notifications: (notifications?.notifications || []).map(mapNotification),
        unreadNotificationCount: notifications?.unreadCount ?? 0,
        supportTickets: (tickets?.tickets || []).map(mapTicket),
        summary: summary?.summary || current.summary,
        savedServices,
        settings: settings?.settings?.preferences
          ? {
              theme: settings.settings.preferences.theme || 'light',
              emailNotifications: settings.settings.preferences.notifications?.email ?? true,
              inAppNotifications: settings.settings.preferences.notifications?.inApp ?? true,
              showProfile: settings.settings.preferences.privacy?.showProfile ?? true,
            }
          : current.settings,
      }
    })
  }, [])

  useEffect(() => {
    if (!authToken) {
      workspaceKeyRef.current = ''
      let active = true
      Promise.resolve()
        .then(() => loadPublicData(() => active))
        .catch((error) => {
          if (active) reportError('Could not load public data', error)
        })
      return () => { active = false }
    }

    let active = true
    api.get('/auth/me')
      .then(({ data }) => {
        if (!active) return
        const user = mapUser(data.user)
        setStore((current) => ({
          ...current,
          users: upsertUser(current.users, user),
          session: { userId: user.id, provider: user.authProvider },
        }))
        setAuthLoading(false)
      })
      .catch((error) => {
        if (!active) return
        reportError('Could not restore your session', error)
        if (error.response?.status === 401) {
          localStorage.removeItem(API_TOKEN_KEY)
          setAuthToken(null)
          setStore(createEmptyStore())
        }
        setAuthLoading(false)
      })

    return () => { active = false }
  }, [authToken, loadPublicData])

  useEffect(() => {
    if (!authToken || !currentUserId || !currentUserRole) return
    const userId = currentUserId
    const role = currentUserRole
    const key = `${userId}:${role || ''}`
    if (workspaceKeyRef.current === key) return
    workspaceKeyRef.current = key
    loadWorkspace({ googleId: userId, role })
  }, [authToken, currentUserId, currentUserRole, loadWorkspace])

  const refreshRealtimeState = useCallback(async () => {
    try {
      const [conversationsResult, notificationsResult] = await Promise.all([
        api.get('/conversations'),
        api.get('/notifications', { params: { limit: 50 } }),
      ])
      setStore((current) => ({
        ...current,
        conversations: conversationsResult.data.conversations.map((conversation) =>
          mapConversation(conversation, currentUserId, current.conversations)),
        notifications: notificationsResult.data.notifications.map(mapNotification),
        unreadNotificationCount: notificationsResult.data.unreadCount,
      }))
    } catch (error) {
      reportError('Could not refresh live updates', error)
    }
  }, [currentUserId])

  useEffect(() => {
    if (!authToken || !currentUserId || !currentUserRole) return undefined

    const socket = io(API_URL, {
      ...(import.meta.env.PROD
        ? { path: '/api/socket-io/socket.io', transports: ['websocket'] }
        : {}),
      auth: { token: authToken },
      withCredentials: true,
    })
    socketRef.current = socket

    function joinConversations() {
      conversationsRef.current.forEach((conversation) => {
        socket.emit('conversation:join', conversation.id, (result) => {
          if (result?.error) toast.error(`Could not join conversation: ${result.error}`)
        })
      })
      refreshRealtimeState()
    }

    socket.on('connect', joinConversations)
    socket.on('connect_error', (error) => toast.error(`Live messaging unavailable: ${error.message}`))
    socket.on('message:new', (message) => {
      setStore((current) => ({
        ...current,
        conversations: updateConversationMessage(current.conversations, message, currentUserId),
      }))
    })
    socket.on('conversation:read', ({ conversationId, readerId }) => {
      if (!conversationId || readerId === currentUserId) return
      setStore((current) => ({
        ...current,
        conversations: current.conversations.map((conversation) => conversation.id === conversationId
          ? {
              ...conversation,
              messages: conversation.messages.map((message) => message.from === 'me'
                ? { ...message, read: true }
                : message),
            }
          : conversation),
      }))
    })
    socket.on('notification:new', (rawNotification) => {
      const notification = mapNotification(rawNotification)
      setStore((current) => {
        if (current.notifications.some((item) => item.id === notification.id)) return current
        return {
          ...current,
          notifications: [notification, ...current.notifications].slice(0, 50),
          unreadNotificationCount: current.unreadNotificationCount + (notification.read ? 0 : 1),
        }
      })
    })
    socket.on('conversation:updated', (update) => {
      setStore((current) => ({
        ...current,
        conversations: current.conversations.map((conversation) => conversation.id === update.conversationId
          ? { ...conversation, lastMessage: update.lastMessage }
          : conversation),
      }))
    })
    socket.on('presence:update', ({ userId, online }) => {
      setStore((current) => ({
        ...current,
        conversations: current.conversations.map((conversation) => conversation.participantId === userId
          ? { ...conversation, online }
          : conversation),
      }))
    })

    return () => {
      socket.disconnect()
      if (socketRef.current === socket) socketRef.current = null
    }
  }, [authToken, currentUserId, currentUserRole, refreshRealtimeState])

  useEffect(() => {
    if (!authToken || !currentUserId || !currentUserRole) return undefined

    const refreshInterval = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshRealtimeState()
    }, 30000)

    return () => window.clearInterval(refreshInterval)
  }, [authToken, currentUserId, currentUserRole, refreshRealtimeState])

  useEffect(() => {
    if (!socketRef.current?.connected) return
    conversationsRef.current.forEach((conversation) => {
      socketRef.current.emit('conversation:join', conversation.id, (result) => {
        if (result?.error) toast.error(`Could not join conversation: ${result.error}`)
      })
    })
  }, [store.conversations])

  const establishSession = useCallback((data, provider) => {
    localStorage.setItem(API_TOKEN_KEY, data.token)
    setAuthToken(data.token)
    setAuthLoading(false)
    const user = mapUser({ ...data.user, authProvider: data.user.authProvider || provider })
    setStore((current) => ({
      ...current,
      users: upsertUser(current.users, user),
      session: { userId: user.id, provider: user.authProvider },
    }))
    return user
  }, [])

  const signInWithPassword = useCallback(async (credentials) => {
    try {
      const { data } = await api.post('/auth/login', credentials)
      return establishSession(data, 'password')
    } catch (error) {
      reportError('Could not sign in', error)
      return null
    }
  }, [establishSession])

  const registerWithPassword = useCallback(async (details) => {
    try {
      const { data } = await api.post('/auth/register', details)
      return establishSession(data, 'password')
    } catch (error) {
      reportError('Could not create account', error)
      return null
    }
  }, [establishSession])

  const selectRole = useCallback(async (role) => {
    try {
      const { data } = await api.put('/auth/role', { role })
      const user = { ...mapUser(data.user), ...currentUser, role }
      setStore((current) => ({ ...current, users: upsertUser(current.users, user) }))
      return user
    } catch (error) {
      reportError('Could not save your role', error)
      return null
    }
  }, [currentUser])

  const uploadImage = useCallback(async (file, scope = 'general') => {
    const formData = new FormData()
    formData.append('image', file)
    formData.append('scope', scope)
    try {
      const { data } = await api.post('/uploads/images', formData)
      return data.image
    } catch (error) {
      reportError('Could not upload image', error)
      return null
    }
  }, [])

  const uploadProfileImage = useCallback(async (file) => {
    const formData = new FormData()
    formData.append('image', file)
    try {
      const { data } = await api.post('/uploads/profile-image', formData)
      const user = mapUser(data.user)
      setStore((current) => ({ ...current, users: upsertUser(current.users, user) }))
      return user
    } catch (error) {
      reportError('Could not update profile picture', error)
      return null
    }
  }, [])

  const uploadProfileCover = useCallback(async (file) => {
    const formData = new FormData()
    formData.append('image', file)
    try {
      const { data } = await api.post('/uploads/profile-cover', formData)
      const user = mapUser(data.user)
      setStore((current) => ({ ...current, users: upsertUser(current.users, user) }))
      return user
    } catch (error) {
      reportError('Could not save profile cover', error)
      return null
    }
  }, [])

  const removeProfileCover = useCallback(async () => {
    try {
      const { data } = await api.delete('/uploads/profile-cover')
      const user = mapUser(data.user)
      setStore((current) => ({ ...current, users: upsertUser(current.users, user) }))
      return user
    } catch (error) {
      reportError('Could not remove profile cover', error)
      return null
    }
  }, [])

  const getPublicProfile = useCallback(async (googleId) => {
    try {
      const { data } = await api.get(`/profiles/${encodeURIComponent(googleId)}`)
      const user = mapUser(data.profile)
      setStore((current) => ({
        ...current,
        users: upsertUser(current.users, user),
        projects: [
          ...current.projects.filter((project) => project.ownerId !== user.id),
          ...(data.projects || []).map(mapProject),
        ],
        services: [
          ...current.services.filter((service) => service.businessId !== user.id),
          ...(data.services || []).map(mapService),
        ],
      }))
      return user
    } catch (error) {
      reportError('Could not load public profile', error)
      return null
    }
  }, [])

  const completeOnboarding = useCallback(async (profile) => {
    try {
      const { data } = await api.post('/onboarding', profilePayload(profile))
      const user = { ...currentUser, ...mapUser(data.profile) }
      setStore((current) => ({ ...current, users: upsertUser(current.users, user) }))
      return user
    } catch (error) {
      reportError('Could not save onboarding details', error)
      return null
    }
  }, [currentUser])

  const updateProfile = useCallback(async (profile) => {
    try {
      const { data } = await api.put('/profile', profilePayload(profile))
      const user = { ...currentUser, ...mapUser(data.profile) }
      setStore((current) => ({ ...current, users: upsertUser(current.users, user) }))
      return user
    } catch (error) {
      reportError('Could not update your profile', error)
      return null
    }
  }, [currentUser])

  const createService = useCallback(async (service) => {
    try {
      const { data } = await api.post('/services', servicePayload(service))
      const created = mapService(data.service)
      setStore((current) => ({ ...current, services: [created, ...current.services] }))
      return created
    } catch (error) {
      reportError('Could not create service', error)
      return null
    }
  }, [])

  const updateService = useCallback(async (id, updates) => {
    const service = store.services.find((item) => item.id === id)
    if (!service) return null
    try {
      const { data } = await api.put(`/services/${id}`, servicePayload({ ...service, ...updates }))
      const updated = mapService(data.service)
      setStore((current) => ({
        ...current,
        services: current.services.map((item) => item.id === id ? updated : item),
      }))
      return updated
    } catch (error) {
      reportError('Could not update service', error)
      return null
    }
  }, [store.services])

  const deleteService = useCallback(async (id) => {
    try {
      await api.delete(`/services/${id}`)
      setStore((current) => ({
        ...current,
        services: current.services.filter((service) => service.id !== id),
        savedServices: current.savedServices.filter((serviceId) => serviceId !== id),
      }))
      return true
    } catch (error) {
      reportError('Could not delete service', error)
      return false
    }
  }, [])

  const createProject = useCallback(async (project) => {
    try {
      const { data } = await api.post('/projects', projectPayload(project))
      const created = mapProject(data.project)
      setStore((current) => ({ ...current, projects: [created, ...current.projects] }))
      return created
    } catch (error) {
      reportError('Could not create project', error)
      return null
    }
  }, [])

  const toggleSavedService = useCallback(async (serviceId) => {
    const isSaved = store.savedServices.includes(serviceId)
    try {
      await (isSaved
        ? api.delete(`/saved-services/${serviceId}`)
        : api.post(`/saved-services/${serviceId}`))
      setStore((current) => ({
        ...current,
        savedServices: isSaved
          ? current.savedServices.filter((id) => id !== serviceId)
          : [...new Set([...current.savedServices, serviceId])],
      }))
      return !isSaved
    } catch (error) {
      reportError('Could not update saved services', error)
      return isSaved
    }
  }, [store.savedServices])

  const viewService = useCallback(async (serviceId) => {
    try {
      const { data } = await api.get(`/services/${serviceId}`)
      const viewed = mapService(data.service)
      setStore((current) => ({
        ...current,
        services: current.services.map((service) => service.id === serviceId ? viewed : service),
        recentlyViewed: [serviceId, ...current.recentlyViewed.filter((id) => id !== serviceId)].slice(0, 20),
      }))
      return viewed
    } catch (error) {
      reportError('Could not load service details', error)
      return null
    }
  }, [])

  const startConversation = useCallback(async (service) => {
    try {
      const { data } = await api.post('/conversations', { serviceId: service.id })
      const otherUser = store.users.find((user) => user.id === service.businessId)
      const conversation = mapConversation({
        ...data.conversation,
        otherUser: {
          googleId: otherUser?.id,
          name: otherUser?.businessName || otherUser?.name,
          picture: otherUser?.avatar,
          role: 'Business',
        },
      }, currentUserId, store.conversations)
      setStore((current) => ({
        ...current,
        conversations: [
          conversation,
          ...current.conversations.filter((item) => item.id !== conversation.id),
        ],
      }))
      return conversation.id
    } catch (error) {
      reportError('Could not start conversation', error)
      return null
    }
  }, [currentUserId, store.conversations, store.users])

  const sendMessage = useCallback(async (conversationId, text) => {
    try {
      const { data } = await api.post(`/conversations/${conversationId}/messages`, { text })
      setStore((current) => ({
        ...current,
        conversations: updateConversationMessage(current.conversations, data.message, currentUserId),
      }))
      return data.message
    } catch (error) {
      reportError('Could not send message', error)
      return null
    }
  }, [currentUserId])

  const markConversationRead = useCallback(async (conversationId) => {
    try {
      const { data } = await api.get(`/conversations/${conversationId}/messages`)
      const messages = data.messages.map((message) => mapMessage({
        ...message,
        readBy: message.senderId === currentUserId
          ? message.readBy
          : [...new Set([...(message.readBy || []), currentUserId])],
      }, currentUserId))
      setStore((current) => ({
        ...current,
        conversations: current.conversations.map((conversation) => conversation.id === conversationId
          ? { ...conversation, messages, unread: 0 }
          : conversation),
      }))
      return true
    } catch (error) {
      reportError('Could not load conversation messages', error)
      return false
    }
  }, [currentUserId])

  const markNotificationRead = useCallback(async (id) => {
    try {
      const { data } = await api.patch(`/notifications/${id}/read`)
      const notification = mapNotification(data.notification)
      setStore((current) => {
        const wasUnread = current.notifications.some((item) => item.id === id && !item.read)
        return {
          ...current,
          notifications: current.notifications.map((item) => item.id === id ? notification : item),
          unreadNotificationCount: Math.max(0, current.unreadNotificationCount - (wasUnread ? 1 : 0)),
        }
      })
    } catch (error) {
      reportError('Could not mark notification read', error)
    }
  }, [])

  const markAllNotificationsRead = useCallback(async () => {
    try {
      await api.patch('/notifications/read-all')
      setStore((current) => ({
        ...current,
        notifications: current.notifications.map((notification) => ({ ...notification, read: true })),
        unreadNotificationCount: 0,
      }))
    } catch (error) {
      reportError('Could not mark notifications read', error)
    }
  }, [])

  const clearNotifications = useCallback(async () => {
    try {
      await api.delete('/notifications')
      setStore((current) => ({ ...current, notifications: [], unreadNotificationCount: 0 }))
      return true
    } catch (error) {
      reportError('Could not clear notifications', error)
      return false
    }
  }, [])

  const addSupportTicket = useCallback(async (ticket) => {
    try {
      const { data } = await api.post('/support/tickets', ticket)
      const created = mapTicket(data.ticket)
      setStore((current) => ({ ...current, supportTickets: [created, ...current.supportTickets] }))
      return created
    } catch (error) {
      reportError('Could not send support request', error)
      return null
    }
  }, [])

  const updateSettings = useCallback(async (settings) => {
    const preferences = {}
    if (settings.theme !== undefined) preferences.theme = settings.theme
    if (settings.emailNotifications !== undefined || settings.inAppNotifications !== undefined) {
      preferences.notifications = {}
      if (settings.emailNotifications !== undefined) preferences.notifications.email = settings.emailNotifications
      if (settings.inAppNotifications !== undefined) preferences.notifications.inApp = settings.inAppNotifications
    }
    if (settings.showProfile !== undefined) preferences.privacy = { showProfile: settings.showProfile }

    try {
      const { data } = await api.patch('/settings', { preferences })
      const saved = data.preferences
      const nextSettings = {
        theme: saved.theme || 'light',
        emailNotifications: saved.notifications?.email ?? true,
        inAppNotifications: saved.notifications?.inApp ?? true,
        showProfile: saved.privacy?.showProfile ?? true,
      }
      localStorage.setItem(LEGACY_STORAGE_KEY, JSON.stringify({ settings: nextSettings }))
      setStore((current) => ({ ...current, settings: nextSettings }))
      return nextSettings
    } catch (error) {
      reportError('Could not save settings', error)
      return null
    }
  }, [])

  const logout = useCallback(() => {
    const token = authToken
    localStorage.removeItem(API_TOKEN_KEY)
    setAuthToken(null)
    setAuthLoading(false)
    setStore(createEmptyStore())
    if (token) {
      api.post('/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } })
        .catch((error) => reportError('Could not contact the server during logout', error))
    }
  }, [authToken])

  const value = useMemo(() => ({
    store,
    currentUser,
    authLoading,
    signInWithPassword,
    registerWithPassword,
    selectRole,
    completeOnboarding,
    updateProfile,
    createService,
    updateService,
    deleteService,
    createProject,
    toggleSavedService,
    viewService,
    startConversation,
    sendMessage,
    markConversationRead,
    markNotificationRead,
    markAllNotificationsRead,
    clearNotifications,
    addSupportTicket,
    updateSettings,
    uploadImage,
    uploadProfileImage,
    uploadProfileCover,
    removeProfileCover,
    getPublicProfile,
    updateProject,
    deleteProject,
    logout,
  }), [
    store, currentUser, authLoading, signInWithPassword, registerWithPassword, selectRole, completeOnboarding, updateProfile,
    createService, updateService, deleteService, createProject, toggleSavedService,
    viewService, startConversation, sendMessage, markConversationRead,
    markNotificationRead, markAllNotificationsRead, clearNotifications, addSupportTicket,
    updateSettings, uploadImage, uploadProfileImage, uploadProfileCover, removeProfileCover,
    getPublicProfile, updateProject, deleteProject, logout,
  ])

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
