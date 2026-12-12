import { ArrowLeft, Bookmark, BriefcaseBusiness, Check, ChevronRight, Image as ImageIcon, Star, UserRound } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useApp } from '../context/useApp'
import { formatINR } from '../utils/currency'
import { toast } from 'sonner'

export function Brand({ light = false }) {
  return (
    <Link className={`brand-lockup ${light ? 'brand-lockup-light' : ''}`} to="/" aria-label="Freelancer Management Platform home">
      <span className="brand-symbol"><BriefcaseBusiness size={19} strokeWidth={2.3} /></span>
      <span className="brand-word">Freelancer<br />Management Platform</span>
    </Link>
  )
}

export function Button({ children, variant = 'primary', className = '', ...props }) {
  return <button className={`button button-${variant} ${className}`} {...props}>{children}</button>
}

export function ProfileAvatar({ src, name, className = '' }) {
  if (src) return <img className={className} src={src} alt={name ? `${name} profile` : ''} />

  return (
    <span className={`profile-avatar-placeholder ${className}`} role="img" aria-label={`${name || 'User'} profile picture`}>
      <UserRound aria-hidden="true" />
    </span>
  )
}

export function PageBackButton({ fallbackPath }) {
  const { currentUser } = useApp()
  const location = useLocation()
  const navigate = useNavigate()
  const fallback = fallbackPath
    || (currentUser?.role === 'Business'
      ? '/business/dashboard'
      : currentUser?.role === 'Customer'
        ? '/customer/dashboard'
        : currentUser
          ? '/select-role'
          : '/landing')

  function goBack() {
    if (typeof window.history.state?.idx === 'number' && window.history.state.idx > 0) {
      navigate(-1)
      return
    }
    navigate(fallback, { replace: true, state: { from: location.pathname } })
  }

  return (
    <div className="page-back-row">
      <button type="button" className="button button-secondary page-back-button" onClick={goBack}>
        <ArrowLeft size={15} /> Back
      </button>
    </div>
  )
}

export function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action && <div className="page-heading-action">{action}</div>}
    </div>
  )
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">{Icon && <Icon size={23} />}</span>
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  )
}

export function StatCard({ icon: Icon, label, value, change, tone = 'violet' }) {
  return (
    <article className="stat-card">
      <div className={`stat-icon tone-${tone}`}><Icon size={19} /></div>
      <p>{label}</p>
      <strong>{value}</strong>
      {change && <span className="stat-change"><Check size={13} /> {change}</span>}
    </article>
  )
}

export function ConfirmDialog({ open, title, description, confirmLabel = 'Delete', onCancel, onConfirm }) {
  if (!open) return null
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onCancel()
    }}>
      <section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="dialog-title">
        <div className="dialog-mark"><Bookmark size={20} /></div>
        <h2 id="dialog-title">{title}</h2>
        <p>{description}</p>
        <div className="dialog-actions">
          <Button variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button variant="danger" onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </section>
    </div>
  )
}

export function ServiceCard({ service, compact = false }) {
  const { currentUser, store, toggleSavedService, startConversation } = useApp()
  const navigate = useNavigate()
  const business = store.users.find((user) => user.id === service.businessId) || {}
  const saved = store.savedServices.includes(service.id)
  const detailPath = currentUser?.role === 'Customer' ? `/customer/services/${service.id}` : '/login'
  const price = formatINR(service.price)

  return (
    <article className={`service-card ${compact ? 'service-card-compact' : ''}`}>
      <div className="service-image-wrap">
        <Link to={detailPath} className="service-image-link" aria-label={`View ${service.title}`}>
          {service.image
            ? <img src={service.image} alt="" className="service-image" loading="lazy" />
            : <span className="service-image-placeholder"><ImageIcon aria-hidden="true" /><span>No service image</span></span>}
        </Link>
        <button
          type="button"
          className={`save-service ${saved ? 'is-saved' : ''}`}
          aria-label={saved ? 'Remove saved service' : 'Save service'}
          onClick={() => {
            if (currentUser?.role === 'Customer') toggleSavedService(service.id)
            else navigate('/login')
          }}
        >
          <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} />
        </button>
        <span className="service-category">{service.category}</span>
      </div>
      <div className="service-card-content">
        <Link to={detailPath} className="service-title">{service.title}</Link>
        <div className="service-business">
            <ProfileAvatar src={business.avatar} name={business.businessName || business.name} className="service-business-avatar" />
          <span>{business.businessName || business.name || 'Independent business'}</span>
          <span className="verified-dot" title="Verified profile"><Check size={10} /></span>
        </div>
        {!compact && <p className="service-description">{service.description}</p>}
        <div className="service-card-bottom">
          <span className="rating"><Star size={14} fill="currentColor" /> {service.rating || 'New'} <small>({service.reviews || 0})</small></span>
          <span className="service-price">From <strong>{price}</strong></span>
        </div>
        {!compact && currentUser?.role === 'Customer' && (
          <button type="button" className="text-action" onClick={async () => {
            const conversationId = await startConversation(service)
            if (conversationId) navigate(`/messages?conversation=${conversationId}`)
            else if (currentUser.id === service.businessId) toast.error('You cannot message your own business.')
          }}>
            Message business <ChevronRight size={15} />
          </button>
        )}
      </div>
    </article>
  )
}
