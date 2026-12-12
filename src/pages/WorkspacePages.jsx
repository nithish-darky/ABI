import { useEffect, useState } from 'react'
import {
  ArrowRight, Bell, BellOff, Check, CheckCheck, CircleHelp, Clock3,
  FileImage, Filter, Heart, ImagePlus, MessageSquare, MoreHorizontal, Paperclip,
  Plus, Send, Search, Settings2, ShieldCheck, Smile, Trash2,
} from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useApp } from '../context/useApp'
import { Button, ConfirmDialog, EmptyState, PageHeading, ProfileAvatar } from '../components/Ui'
import { formatINR } from '../utils/currency'

const MAX_MESSAGE_WORDS = 100

function countWords(text) {
  const trimmed = text.trim()
  return trimmed ? trimmed.split(/\s+/u).length : 0
}

export function ServicesPage() {
  const { currentUser, store, updateService, deleteService } = useApp()
  const [filter, setFilter] = useState('All')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const services = store.services.filter((service) => service.businessId === currentUser?.id)
  const visible = services.filter((service) => filter === 'All' || service.status === filter)

  async function toggleStatus(service) {
    const status = service.status === 'Active' ? 'Unpublished' : 'Active'
    const updated = await updateService(service.id, { status })
    if (!updated) return
    toast.success(status === 'Active' ? 'Service published.' : 'Service unpublished.')
  }

  async function confirmDelete() {
    const deleted = await deleteService(deleteTarget.id)
    if (!deleted) return
    setDeleteTarget(null)
    toast.success('Service deleted.')
  }

  return (
    <div>
      <PageHeading eyebrow="YOUR OFFERINGS" title="My services" description="Keep your services current, clear, and easy to discover." action={<Link to="/business/services/add" className="button button-primary"><Plus size={16} /> Add a service</Link>} />
      <div className="service-manager-toolbar"><div className="segmented-control">{['All', 'Active', 'Draft', 'Unpublished'].map((status) => <button key={status} className={filter === status ? 'segment-active' : ''} onClick={() => setFilter(status)}>{status}<small>{status === 'All' ? services.length : services.filter((service) => service.status === status).length}</small></button>)}</div><span className="mock-data-note"><span className="live-dot" /> Synced with your database</span></div>
      {visible.length ? <div className="managed-service-grid">{visible.map((service) => <article className="managed-service-card" key={service.id}>
        <div className="managed-service-image">{service.image ? <img src={service.image} alt="" /> : <Link className="managed-service-image-placeholder" to={`/business/services/edit/${service.id}`}><ImagePlus size={25} /><span>Add service image</span></Link>}<span className={`status-pill status-${service.status.toLowerCase()}`}>{service.status}</span><button className="icon-button managed-menu" aria-label="More service actions"><MoreHorizontal size={18} /></button></div>
        <div className="managed-service-body"><span className="eyebrow">{service.category}</span><h2>{service.title}</h2><p>{service.description}</p><div className="managed-service-meta"><span><strong>{formatINR(service.price)}</strong> starting</span><span><Clock3 size={14} /> {service.deliveryDays} days</span></div><div className="managed-service-stats"><span><span className="rating-star">★</span> {service.rating || 'New'} <small>({service.reviews || 0})</small></span><span><span className="views-dot" /> {(service.views || 0).toLocaleString()} views</span></div><div className="managed-service-actions"><Link to={`/business/services/edit/${service.id}`} className="button button-secondary">Edit</Link><button className="button button-quiet" onClick={() => toggleStatus(service)}>{service.status === 'Active' ? 'Unpublish' : 'Publish'}</button><button className="icon-button delete-icon" onClick={() => setDeleteTarget(service)} aria-label={`Delete ${service.title}`}><Trash2 size={16} /></button></div></div>
      </article>)}</div> : <EmptyState icon={Filter} title={filter === 'All' ? 'Your next service starts here' : `No ${filter.toLowerCase()} services`} description="Create a clear service listing so customers know how you can help." action={<Link className="button button-primary" to="/business/services/add"><Plus size={15} /> Add your first service</Link>} />}
      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete this service?" description={`“${deleteTarget?.title}” will be deleted from your account.`} confirmLabel="Delete service" onCancel={() => setDeleteTarget(null)} onConfirm={confirmDelete} />
    </div>
  )
}

export function ServiceFormPage() {
  const { id } = useParams()
  const { currentUser, store, createService, updateService, uploadImage } = useApp()
  const navigate = useNavigate()
  const editing = Boolean(id)
  const service = store.services.find((item) => item.id === id && item.businessId === currentUser?.id)
  const [saving, setSaving] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [form, setForm] = useState(() => ({
    title: service?.title || '',
    category: service?.category || '',
    description: service?.description || '',
    image: service?.image || '',
    included: service?.included?.join(', ') || '',
    technologies: service?.technologies?.join(', ') || '',
    price: service?.price ?? '',
    deliveryDays: service?.deliveryDays ?? 7,
    requirements: service?.requirements || '',
    imageMetadata: service?.imageMetadata || null,
  }))

  useEffect(() => {
    if (!editing || !service) return
    let active = true
    Promise.resolve().then(() => {
      if (!active) return
      setForm({
        title: service.title || '',
        category: service.category || '',
        description: service.description || '',
        image: service.image || '',
        included: service.included?.join(', ') || '',
        technologies: service.technologies?.join(', ') || '',
        price: service.price ?? '',
        deliveryDays: service.deliveryDays ?? 7,
        requirements: service.requirements || '',
        imageMetadata: service.imageMetadata || null,
      })
    })
    return () => { active = false }
  }, [editing, service])

  if (editing && !service) return <EmptyState icon={FileImage} title="Service not found" description="This service does not belong to your business account." action={<Link to="/business/services" className="button button-primary">Back to services</Link>} />

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function save(event, status) {
    event.preventDefault()
    if (saving || uploadingImage) return
    setSaving(true)
    const data = {
      ...form,
      price: Number(form.price),
      deliveryDays: Number(form.deliveryDays),
      included: form.included.split(',').map((item) => item.trim()).filter(Boolean),
      technologies: form.technologies.split(',').map((item) => item.trim()).filter(Boolean),
      status,
    }
    try {
      const saved = editing ? await updateService(id, data) : await createService(data)
      if (!saved) return
      toast.success(status === 'Draft' ? 'Draft saved.' : 'Service saved.')
      navigate('/business/services')
    } finally {
      setSaving(false)
    }
  }

  async function uploadSelectedImage(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setUploadingImage(true)
    try {
      const uploaded = await uploadImage(file, 'service')
      if (uploaded) {
        change('image', uploaded.url)
        change('imageMetadata', uploaded.publicId ? uploaded : null)
        toast.success('Service image uploaded.')
      }
    } finally {
      setUploadingImage(false)
      event.target.value = ''
    }
  }

  return (
    <div>
      <PageHeading eyebrow={editing ? 'UPDATE YOUR OFFERING' : 'SHARE WHAT YOU DO'} title={editing ? 'Edit service' : 'Add a service'} description="Make it easy for the right customer to see how you can help." />
      <form className="service-editor" onSubmit={(event) => save(event, 'Active')}>
        <div className="service-editor-main">
          <section className="panel editor-section"><div className="editor-section-heading"><span>01</span><div><h2>The essentials</h2><p>Start with a clear title and a helpful description.</p></div></div>
            <label className="field-label">Service title<input required maxLength="100" value={form.title} onChange={(event) => change('title', event.target.value)} placeholder="e.g. A brand identity that feels unmistakably you" /></label>
            <label className="field-label">Category<select required value={form.category} onChange={(event) => change('category', event.target.value)}><option value="">Choose a category</option>{['Design & Branding', 'Web Development', 'Writing & Content', 'Marketing', 'Video & Motion', 'Product Design', 'Other'].map((category) => <option key={category}>{category}</option>)}</select></label>
            <label className="field-label">Service description<textarea required rows="6" maxLength="1800" value={form.description} onChange={(event) => change('description', event.target.value)} placeholder="What makes this service useful? What can a customer expect?" /><small className="char-count">{form.description.length}/1800</small></label>
          </section>
          <section className="panel editor-section"><div className="editor-section-heading"><span>02</span><div><h2>Make it tangible</h2><p>Show your work and describe what’s included.</p></div></div>
            <label className="field-label">Upload cover image<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingImage || saving} onChange={uploadSelectedImage} /><small>JPEG, PNG, or WebP; maximum 5 MB. If no image is added, a neutral placeholder is shown.</small></label>
            <label className="field-label">Cover image URL<input type="url" value={form.image} onChange={(event) => { change('image', event.target.value); if (event.target.value !== form.imageMetadata?.url) change('imageMetadata', null) }} placeholder="https://your-image.jpg" /></label>
            {form.image && <img className="form-image-preview" src={form.image} alt="Service preview" />}
            <label className="field-label">What’s included<input value={form.included} onChange={(event) => change('included', event.target.value)} placeholder="Discovery call, 2 revisions, handoff files" /><small>Separate items with commas.</small></label>
            <label className="field-label">Tools & technologies<input value={form.technologies} onChange={(event) => change('technologies', event.target.value)} placeholder="Figma, React, Webflow" /></label>
            <label className="field-label">Customer requirements<textarea rows="3" value={form.requirements} onChange={(event) => change('requirements', event.target.value)} placeholder="What should a customer share before you begin?" /></label>
          </section>
        </div>
        <aside className="service-editor-side">
          <section className="panel editor-section"><div className="editor-section-heading"><span>03</span><div><h2>Pricing & delivery</h2><p>Set a clear starting point.</p></div></div><label className="field-label">Starting price (INR)<div className="input-prefix"><span>₹</span><input type="number" min="0" step="1" required value={form.price} onChange={(event) => change('price', event.target.value)} placeholder="500" /></div></label><label className="field-label">Delivery time<select value={form.deliveryDays} onChange={(event) => change('deliveryDays', event.target.value)}>{[1, 3, 5, 7, 10, 14, 21, 30].map((days) => <option value={days} key={days}>{days} days</option>)}</select></label></section>
          <section className="panel publish-help"><span className="publish-help-icon"><ShieldCheck size={18} /></span><h3>Good expectations make good work.</h3><p>Share what’s included and what you’ll need from a customer. It makes the first conversation much easier.</p></section>
          <div className="editor-actions"><Button type="button" variant="secondary" disabled={saving || uploadingImage} onClick={(event) => save(event, 'Draft')}>{saving ? 'Saving…' : 'Save as draft'}</Button><Button type="submit" disabled={saving || uploadingImage}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Publish service'} <ArrowRight size={15} /></Button></div>
          <p className="local-save-note"><Check size={13} /> Changes are saved to your account.</p>
        </aside>
      </form>
    </div>
  )
}

export function MessagesPage() {
  const { currentUser, store, sendMessage, markConversationRead } = useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState('')
  const [mobileChat, setMobileChat] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [messageLoadError, setMessageLoadError] = useState(false)
  const [sending, setSending] = useState(false)
  const draftWordCount = countWords(draft)
  const exceedsWordLimit = draftWordCount > MAX_MESSAGE_WORDS
  const selectedId = searchParams.get('conversation')
  const conversations = store.conversations
  const visible = conversations.filter((conversation) => conversation.participantName.toLowerCase().includes(query.toLowerCase()))
  const selected = conversations.find((conversation) => conversation.id === selectedId) || visible[0]

  useEffect(() => {
    if (!selected?.id) return undefined
    let active = true
    const refreshMessages = () => {
      if (document.visibilityState === 'visible') markConversationRead(selected.id)
    }
    Promise.resolve()
      .then(async () => {
        if (!active) return
        setLoadingMessages(true)
        setMessageLoadError(false)
        const loaded = await markConversationRead(selected.id)
        if (active) setMessageLoadError(!loaded)
      })
      .finally(() => {
        if (active) setLoadingMessages(false)
      })
    const refreshInterval = window.setInterval(refreshMessages, 15000)
    return () => {
      active = false
      window.clearInterval(refreshInterval)
    }
  }, [selected?.id, markConversationRead])

  function choose(conversation) {
    setSearchParams({ conversation: conversation.id })
    setMobileChat(true)
  }

  async function send(event) {
    event.preventDefault()
    if (!draft.trim() || !selected || sending) return
    if (exceedsWordLimit) {
      toast.error(`Messages can contain up to ${MAX_MESSAGE_WORDS} words.`)
      return
    }
    setSending(true)
    try {
      const message = await sendMessage(selected.id, draft.trim())
      if (message) setDraft('')
    } finally {
      setSending(false)
    }
  }

  const active = selected || null

  return (
    <div className="messages-page">
      <PageHeading eyebrow="YOUR INBOX" title="Messages" description="Good work starts with a good conversation." />
      <div className={`chat-shell ${mobileChat ? 'chat-mobile-open' : ''}`}>
        <aside className="conversation-sidebar">
          <div className="conversation-title"><h2>Conversations</h2><button className="icon-button" aria-label="More conversations"><MoreHorizontal size={18} /></button></div>
          <div className="conversation-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search people" /></div>
          <span className="inbox-filter-label">RECENT</span>
          <div className="conversation-list">{visible.map((conversation) => <button className={`conversation-item ${active?.id === conversation.id ? 'conversation-selected' : ''}`} key={conversation.id} onClick={() => choose(conversation)}>
            <span className="conversation-avatar"><ProfileAvatar src={conversation.avatar} name={conversation.participantName} />{conversation.online && <i />}</span>
            <span className="conversation-item-copy"><span><b>{conversation.participantName}</b><small>{conversation.lastMessage}</small></span><span className="conversation-meta"><small>{conversation.messages.at(-1)?.time || ''}</small>{conversation.unread > 0 && <i>{conversation.unread}</i>}</span></span>
          </button>)}</div>
          <div className="mock-data-note chat-demo-note"><span className="live-dot" /> Live conversations · database synced</div>
        </aside>
        {active ? <section className="chat-panel">
          <header className="chat-header"><button className="icon-button chat-back-button" onClick={() => setMobileChat(false)} aria-label="Back to conversations">←</button><ProfileAvatar src={active.avatar} name={active.participantName} className="chat-profile-avatar" /><div><b>{active.participantName}</b><small><span className={active.online ? 'online-dot' : 'offline-dot'} /> {active.online ? 'Online' : 'Offline'}</small></div><button className="icon-button chat-more"><MoreHorizontal size={18} /></button></header>
          {active.serviceTitle && <div className="chat-context-card"><span className="chat-context-icon"><Heart size={16} /></span><span><small>ENQUIRY ABOUT</small><b>{active.serviceTitle}</b></span><Link to={currentUser?.role === 'Customer' ? `/customer/services/${active.serviceId}` : '/business/services'}>View service <ArrowRight size={13} /></Link></div>}
          <div className="chat-message-list">
            <div className="conversation-day"><span>Today</span></div>
            {loadingMessages && <div className="route-loading"><span className="route-spinner" /> Loading messages...</div>}
            {!loadingMessages && messageLoadError && <p className="auth-error" role="alert">Messages could not be loaded. Select the conversation again to retry.</p>}
            {!loadingMessages && !messageLoadError && active.messages.length === 0 && <p className="empty-message-state">No messages yet. Send the first message to get started.</p>}
            {!loadingMessages && !messageLoadError && active.messages.map((message, index) => {
              const fromMe = message.from === 'me'
              const previous = active.messages[index - 1]
              const grouped = previous?.from === message.from
              return <div key={message.id} className={`message-row ${fromMe ? 'message-row-me' : ''} ${grouped ? 'message-row-grouped' : ''}`}>
                {!fromMe && !grouped && <ProfileAvatar src={active.avatar} name={active.participantName} className="message-profile-avatar" />}
                {!fromMe && grouped && <span className="message-avatar-placeholder" />}
                <div className="message-bubble-wrap"><div className="message-bubble">{message.text}</div><small>{message.time}{fromMe && message.read && <CheckCheck size={12} />}</small></div>
              </div>
            })}
          </div>
          <form className="chat-composer" onSubmit={send}><button type="button" className="icon-button" onClick={() => toast.info('Only existing HTTP(S) attachment links are supported.')} aria-label="Attach file"><Paperclip size={18} /></button><input value={draft} maxLength={5000} onChange={(event) => setDraft(event.target.value)} placeholder="Write a thoughtful message..." aria-label="Write a message" aria-invalid={exceedsWordLimit} aria-describedby="chat-message-word-count" /><button type="button" className="icon-button" onClick={() => setDraft((value) => `${value}😊`)} aria-label="Add emoji"><Smile size={18} /></button><button className="send-message-button" disabled={!draft.trim() || exceedsWordLimit || sending} aria-label="Send message"><Send size={17} /></button></form>
          <p id="chat-message-word-count" className={`chat-disclaimer ${exceedsWordLimit ? 'chat-disclaimer-over-limit' : ''}`} aria-live="polite">{draftWordCount}/{MAX_MESSAGE_WORDS} words{exceedsWordLimit ? ' — shorten your message to send.' : ''} · Messages are stored in the database and delivered live to conversation members.</p>
        </section> : <EmptyState icon={MessageSquare} title="Your inbox is quiet" description="Start a conversation from a service you’re interested in." action={<Link className="button button-primary" to="/customer/explore">Explore services</Link>} />}
      </div>
    </div>
  )
}

export function NotificationsPage() {
  const { store, markNotificationRead, markAllNotificationsRead, clearNotifications } = useApp()
  const [confirmClear, setConfirmClear] = useState(false)
  const unread = store.unreadNotificationCount ?? store.notifications.filter((notice) => !notice.read).length

  async function confirmClearNotifications() {
    const cleared = await clearNotifications()
    if (!cleared) return
    setConfirmClear(false)
    toast.success('Notifications cleared.')
  }

  return (
    <div>
      <PageHeading eyebrow="STAY IN THE LOOP" title="Notifications" description={unread ? `You have ${unread} updates to catch up on.` : 'You’re all caught up.'} action={<div className="notification-actions">{unread > 0 && <Button variant="secondary" onClick={markAllNotificationsRead}><CheckCheck size={15} /> Mark all read</Button>}{store.notifications.length > 0 && <button className="button button-quiet" onClick={() => setConfirmClear(true)}><Trash2 size={15} /> Clear all</button>}</div>} />
      <div className="notification-list">{store.notifications.map((notice) => <article className={`notification-card ${notice.read ? '' : 'notification-unread'}`} key={notice.id} onClick={() => markNotificationRead(notice.id)}>
        <span className={`notification-icon notification-${notice.type}`}><NotificationIcon type={notice.type} /></span><div className="notification-copy"><div><h2>{notice.title}</h2>{!notice.read && <span className="unread-dot" />}</div><p>{notice.body}</p><small><Clock3 size={12} /> {notice.time}</small></div><button className="icon-button" onClick={(event) => { event.stopPropagation(); markNotificationRead(notice.id) }} aria-label="Mark as read"><Check size={16} /></button>
      </article>)}</div>
      {!store.notifications.length && <EmptyState icon={BellOff} title="No notifications" description="New messages and updates will show up here." />}
      <ConfirmDialog open={confirmClear} title="Clear all notifications?" description="This permanently removes your notifications from the account." confirmLabel="Clear notifications" onCancel={() => setConfirmClear(false)} onConfirm={confirmClearNotifications} />
    </div>
  )
}

export function HelpPage() {
  const { addSupportTicket, store } = useApp()
  const [expanded, setExpanded] = useState(0)
  const [submitted, setSubmitted] = useState(false)
  const faqs = [
    { q: 'How does a service enquiry work?', a: 'Open a service you like and message the business. Conversation messages are stored and delivered live to both members.' },
    { q: 'Can I change my workspace later?', a: 'Your account role and profile are saved to your account. Contact support if you need help changing your workspace.' },
    { q: 'Are payments processed here?', a: 'No. This platform does not collect payment details or process transactions.' },
    { q: 'Where are my changes stored?', a: 'Your profile, services, projects, messages, and notifications are saved in the application database.' },
  ]

  async function submitTicket(event) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(event.currentTarget)
    const ticket = await addSupportTicket({ subject: formData.get('subject'), message: formData.get('message') })
    if (!ticket) return
    form.reset()
    setSubmitted(true)
    toast.success('Support request sent.')
  }

  return (
    <div>
      <PageHeading eyebrow="WE’RE HERE TO HELP" title="Help & support" description="Find a quick answer or send a support request." />
      <div className="help-layout">
        <section className="panel faq-panel"><div className="panel-heading"><div><h2>Frequently asked</h2><p>Helpful answers to get you moving.</p></div><CircleHelp size={20} /></div>
          {faqs.map((faq, index) => <div className={`faq-item ${expanded === index ? 'faq-expanded' : ''}`} key={faq.q}><button onClick={() => setExpanded(expanded === index ? -1 : index)}><span>{faq.q}</span><span>{expanded === index ? '−' : '+'}</span></button>{expanded === index && <p>{faq.a}</p>}</div>)}
          <div className="help-category-grid"><div><span>01</span><b>Getting started</b><small>Profiles & accounts</small></div><div><span>02</span><b>Working together</b><small>Services & messages</small></div><div><span>03</span><b>Your workspace</b><small>Settings & privacy</small></div></div>
        </section>
        <section className="panel support-form-panel"><div className="panel-heading"><div><h2>Send us a note</h2><p>Your request is saved to your support history.</p></div><MessageSquare size={19} /></div>{submitted && <div className="success-note"><Check size={15} /> Your request was saved.</div>}<form onSubmit={submitTicket}><label className="field-label">Subject<input name="subject" required maxLength="120" placeholder="How can we help?" /></label><label className="field-label">What’s going on?<textarea name="message" rows="5" required maxLength="1200" placeholder="Share a few details..." /></label><Button type="submit">Send request <ArrowRight size={15} /></Button></form></section>
      </div>
      {store.supportTickets.length > 0 && <section className="panel support-history"><div className="panel-heading"><div><h2>Your support history</h2><p>Saved to your account.</p></div></div>{store.supportTickets.map((ticket) => <div className="ticket-row" key={ticket.id}><span className="status-pill status-active">{ticket.status}</span><span><b>{ticket.subject}</b><small>{new Date(ticket.createdAt).toLocaleDateString()}</small></span></div>)}</section>}
    </div>
  )
}

export function SettingsPage() {
  const { currentUser, store, updateProfile, updateSettings, uploadProfileImage } = useApp()
  const [name, setName] = useState(currentUser?.name || '')
  const [email] = useState(currentUser?.email || '')
  const [uploadingPicture, setUploadingPicture] = useState(false)
  const dark = store.settings.theme === 'dark'

  async function saveAccount(event) {
    event.preventDefault()
    const saved = await updateProfile({ name })
    if (saved) toast.success('Account details saved.')
  }

  async function changePicture(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setUploadingPicture(true)
    try {
      const saved = await uploadProfileImage(file)
      if (saved) toast.success('Profile picture updated.')
    } finally {
      setUploadingPicture(false)
      event.target.value = ''
    }
  }

  return (
    <div>
      <PageHeading eyebrow="YOUR ACCOUNT" title="Settings" description="Your preferences are saved to your account." />
      <div className="settings-layout">
        <aside className="settings-nav"><a className="settings-nav-active" href="#account">Account</a><a href="#preferences">Preferences</a><a href="#privacy">Privacy</a></aside>
        <div className="settings-sections">
          <form className="panel settings-panel" id="account" onSubmit={saveAccount}><div className="settings-panel-heading"><span className="settings-icon"><Settings2 size={18} /></span><div><h2>Account details</h2><p>Update your profile name and picture. Email is your sign-in address and cannot be changed here.</p></div></div><div className="profile-picture-upload"><ProfileAvatar src={currentUser?.avatar} name={currentUser?.name} className="settings-profile-avatar" /><label className="field-label">Profile picture<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingPicture} onChange={changePicture} /><small>{uploadingPicture ? 'Uploading…' : 'JPEG, PNG, or WebP; maximum 5 MB.'}</small></label></div><div className="form-grid"><label className="field-label">Full name<input value={name} onChange={(event) => setName(event.target.value)} /></label><label className="field-label">Email address<input type="email" value={email} readOnly /></label></div><Button type="submit">Save changes</Button></form>
          <section className="panel settings-panel" id="preferences"><div className="settings-panel-heading"><span className="settings-icon"><Bell size={18} /></span><div><h2>Preferences</h2><p>Choose how your space should feel.</p></div></div><SettingsToggle title="Dark appearance" description="Use a softer, lower-light workspace." checked={dark} onChange={() => updateSettings({ theme: dark ? 'light' : 'dark' })} /><SettingsToggle title="Email notifications" description="Save your email notification preference." checked={store.settings.emailNotifications} onChange={() => updateSettings({ emailNotifications: !store.settings.emailNotifications })} /><SettingsToggle title="In-app notifications" description="Save your in-app notification preference." checked={store.settings.inAppNotifications} onChange={() => updateSettings({ inAppNotifications: !store.settings.inAppNotifications })} /></section>
          <section className="panel settings-panel" id="privacy"><div className="settings-panel-heading"><span className="settings-icon"><ShieldCheck size={18} /></span><div><h2>Privacy & safety</h2><p>Control whether your profile appears publicly.</p></div></div><SettingsToggle title="Show public profile" description="Let people discover your profile in the marketplace." checked={store.settings.showProfile} onChange={() => updateSettings({ showProfile: !store.settings.showProfile })} /><div className="privacy-message"><ShieldCheck size={17} /><span><b>Your account data is database-backed.</b><small>Your profile, preferences, services, and conversations are associated with your account.</small></span></div></section>
        </div>
      </div>
    </div>
  )
}

function SettingsToggle({ title, description, checked, onChange }) {
  return <div className="settings-toggle-row"><div><b>{title}</b><small>{description}</small></div><button type="button" role="switch" aria-checked={checked} className={`switch ${checked ? 'switch-on' : ''}`} onClick={onChange}><span /></button></div>
}

function NotificationIcon({ type }) {
  if (type === 'message') return <MessageSquare size={18} />
  if (type === 'service') return <Heart size={18} />
  if (type === 'profile') return <Check size={18} />
  return <Bell size={18} />
}
