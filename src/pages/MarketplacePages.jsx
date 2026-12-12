import { useEffect, useMemo, useState } from 'react'
import {
  ArrowRight, Bookmark, Check, Clock3, ImagePlus, MapPin, MessageSquare, Search,
  ShieldCheck, Star, Trash2, Users, X,
} from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { useApp } from '../context/useApp'
import { Button, EmptyState, PageBackButton, PageHeading, ProfileAvatar, ServiceCard } from '../components/Ui'
import { formatINR } from '../utils/currency'

export function ExploreServicesPage() {
  const { store } = useApp()
  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [category, setCategory] = useState(searchParams.get('category') || '')
  const [technology, setTechnology] = useState('')
  const [location, setLocation] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [maxDelivery, setMaxDelivery] = useState('')
  const [sort, setSort] = useState('newest')

  const services = useMemo(() => {
    const filtered = store.services.filter((service) => {
      const business = store.users.find((user) => user.id === service.businessId) || {}
      const text = `${service.title} ${service.description} ${service.category} ${(service.technologies || []).join(' ')} ${business.businessName || business.name}`.toLowerCase()
      return service.status === 'Active'
        && (!search || text.includes(search.toLowerCase()))
        && (!category || service.category === category)
        && (!technology || service.technologies?.some((item) => item.toLowerCase().includes(technology.toLowerCase())))
        && (!location || business.location?.toLowerCase().includes(location.toLowerCase()))
        && (!maxPrice || Number(service.price) <= Number(maxPrice))
        && (!maxDelivery || Number(service.deliveryDays) <= Number(maxDelivery))
    })
    if (sort === 'price-low') return filtered.sort((a, b) => a.price - b.price)
    if (sort === 'price-high') return filtered.sort((a, b) => b.price - a.price)
    if (sort === 'popular') return filtered.sort((a, b) => b.views - a.views)
    return filtered
  }, [store.services, store.users, search, category, technology, location, maxPrice, maxDelivery, sort])

  return (
    <div>
      <PageHeading eyebrow="THE MARKETPLACE" title="Find your next great collaborator." description="Thoughtful services from independent people who care about the work." />
      <div className="marketplace-search"><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search services, skills, or people" /><kbd>↵</kbd></div>
      <div className="marketplace-layout">
        <aside className="filter-panel">
          <div className="filter-heading"><h2>Filters</h2><button type="button" onClick={() => { setCategory(''); setTechnology(''); setLocation(''); setMaxPrice(''); setMaxDelivery('') }}>Clear all</button></div>
          <label className="filter-label">Category<select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">All categories</option>{[...new Set(store.services.map((service) => service.category))].map((item) => <option key={item}>{item}</option>)}</select></label>
          <label className="filter-label">Technology<input value={technology} onChange={(event) => setTechnology(event.target.value)} placeholder="e.g. Figma" /></label>
          <label className="filter-label">Max budget <span className="filter-value">{maxPrice ? formatINR(maxPrice) : 'Any'}</span><input type="range" min="0" max="2000" step="50" value={maxPrice || 2000} onChange={(event) => setMaxPrice(event.target.value === '2000' ? '' : event.target.value)} /></label>
          <label className="filter-label">Delivery time<select value={maxDelivery} onChange={(event) => setMaxDelivery(event.target.value)}><option value="">Any timeline</option><option value="3">Up to 3 days</option><option value="7">Up to 1 week</option><option value="14">Up to 2 weeks</option><option value="30">Up to a month</option></select></label>
          <label className="filter-label">Location<input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="City or region" /></label>
          <div className="filter-note"><ShieldCheck size={16} /><span>Every profile is reviewed by our community.</span></div>
        </aside>
        <section className="marketplace-results">
          <div className="results-toolbar"><span><strong>{services.length}</strong> thoughtful services</span><label>Sort by <select value={sort} onChange={(event) => setSort(event.target.value)}><option value="newest">Recommended</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="popular">Most popular</option></select></label></div>
          {services.length ? <div className="service-grid">{services.map((service) => <ServiceCard service={service} key={service.id} />)}</div> : <EmptyState icon={Search} title="Nothing quite matches yet" description="Try a different search or clear a filter to see more services." action={<Button variant="secondary" onClick={() => { setSearch(''); setCategory(''); setTechnology(''); setLocation(''); setMaxPrice(''); setMaxDelivery('') }}>Clear filters</Button>} />}
        </section>
      </div>
    </div>
  )
}

export function ServiceDetailPage() {
  const { id } = useParams()
  const { currentUser, store, toggleSavedService, startConversation, viewService } = useApp()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const service = store.services.find((item) => item.id === id)
  useEffect(() => {
    let active = true
    Promise.resolve()
      .then(() => viewService(id))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [id, viewService])
  if (!service && loading) return <div className="route-loading"><span className="route-spinner" /> Loading service...</div>
  if (!service) return <EmptyState icon={Search} title="Service not found" description="This service may have been removed." action={<Link className="button button-primary" to="/customer/explore">Back to services</Link>} />
  const business = store.users.find((user) => user.id === service.businessId) || {}
  const isSaved = store.savedServices.includes(service.id)

  async function startMessage() {
    const conversationId = await startConversation(service)
    if (conversationId) navigate(`/messages?conversation=${conversationId}`)
    else if (currentUser?.id === service.businessId) toast.error('You cannot message your own business.')
  }

  return (
    <div className="service-detail-page">
      <div className="detail-layout">
        <div className="detail-main">
          <div className="detail-cover">{service.image ? <img src={service.image} alt="" /> : <div className="service-image-placeholder"><ImagePlus aria-hidden="true" /><span>No service image</span></div>}<span className="detail-category">{service.category}</span><button className={`save-service detail-save ${isSaved ? 'is-saved' : ''}`} onClick={() => toggleSavedService(service.id)} aria-label="Save service"><Bookmark size={18} fill={isSaved ? 'currentColor' : 'none'} /></button></div>
          <h1>{service.title}</h1>
          <div className="detail-rating"><span className="rating"><Star size={15} fill="currentColor" /> {service.rating} <small>({service.reviews} reviews)</small></span><span className="detail-dot">·</span><span>{service.views?.toLocaleString()} views</span></div>
          <div className="detail-business-inline"><ProfileAvatar src={business.avatar} name={business.businessName || business.name} className="detail-business-avatar" /><span>Offered by <Link to={`/profile/${business.id}`}>{business.businessName || business.name}</Link></span><span className="verified-dot"><Check size={10} /></span></div>
          <section className="detail-section"><h2>About this service</h2><p>{service.description}</p></section>
          <section className="detail-section"><h2>What’s included</h2><div className="included-grid">{(service.included || []).map((item) => <span key={item}><Check size={15} /> {item}</span>)}</div></section>
          <section className="detail-section"><h2>Tools & technologies</h2><div className="technology-tags">{service.technologies?.map((technology) => <span key={technology}>{technology}</span>)}</div></section>
          <section className="detail-section requirements-box"><h2>What I’ll need from you</h2><p>{service.requirements || 'We’ll work through the details together once we start a conversation.'}</p></section>
        </div>
        <aside className="detail-sidebar">
          <div className="panel detail-price-card"><span className="eyebrow">STARTING AT</span><strong className="detail-price">{formatINR(service.price)}</strong><span className="delivery-line"><Clock3 size={15} /> {service.deliveryDays} day delivery</span><Button onClick={startMessage}><MessageSquare size={16} /> Message business</Button><p className="safe-check"><ShieldCheck size={14} /> No pressure. Just a conversation.</p></div>
          <Link to={`/profile/${business.id}`} className="panel business-mini-profile"><ProfileAvatar src={business.avatar} name={business.businessName || business.name} className="business-mini-avatar" /><div><span className="eyebrow">YOUR COLLABORATOR</span><h3>{business.businessName || business.name}</h3><span><Star size={13} fill="currentColor" /> {business.rating} · {business.reviews} reviews</span></div><ArrowRight size={16} /></Link>
        </aside>
      </div>
    </div>
  )
}

export function FindBusinessesPage() {
  const { store } = useApp()
  const [query, setQuery] = useState('')
  const businesses = store.users.filter((user) => user.role === 'Business' && `${user.name} ${user.businessName} ${user.category} ${user.location} ${(user.skills || []).join(' ')}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <div>
      <PageHeading eyebrow="INDEPENDENT PEOPLE, GOOD WORK" title="Find a business to build with." description="Meet the people behind the services and find the right kind of collaborator." />
      <div className="marketplace-search"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search businesses, skills, or location" /></div>
      <div className="business-grid">{businesses.map((business) => <article className="business-card" key={business.id}>
        <div className="business-card-cover" />
        <ProfileAvatar className="business-avatar" src={business.avatar} name={business.businessName || business.name} />
        <div className="business-card-body"><span className="eyebrow">{business.category || 'Independent business'}</span><h2>{business.businessName || business.name}</h2><p className="business-location"><MapPin size={14} /> {business.location || 'Remote'}</p><p>{business.about || 'Independent creative, ready to collaborate.'}</p><div className="business-rating"><Star size={14} fill="currentColor" /> {business.rating || 'New'} <small>({business.reviews || 0} reviews)</small></div><div className="technology-tags">{business.skills?.slice(0, 3).map((skill) => <span key={skill}>{skill}</span>)}</div><Link className="button button-secondary button-full" to={`/profile/${business.id}`}>View profile <ArrowRight size={15} /></Link></div>
      </article>)}</div>
      {!businesses.length && <EmptyState icon={Users} title="No businesses found" description="Try searching for a different skill or location." />}
    </div>
  )
}

export function BusinessProfilePage() {
  const { currentUser, store, updateProfile } = useApp()
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ name: currentUser?.name || '', businessName: currentUser?.businessName || '', category: currentUser?.category || '', location: currentUser?.location || '', about: currentUser?.about || '', skills: currentUser?.skills?.join(', ') || '', technologies: currentUser?.technologies?.join(', ') || '', website: currentUser?.website || '' })
  const projects = store.projects.filter((project) => project.ownerId === currentUser?.id)
  const services = store.services.filter((service) => service.businessId === currentUser?.id)

  async function save(event) {
    event.preventDefault()
    const saved = await updateProfile({ ...form, skills: form.skills.split(',').map((item) => item.trim()).filter(Boolean), technologies: form.technologies.split(',').map((item) => item.trim()).filter(Boolean) })
    if (!saved) return
    setEditing(false)
    toast.success('Business profile updated.')
  }

  return (
    <div>
      <PageHeading eyebrow="YOUR PUBLIC PRESENCE" title="Business profile" description="A clear, human introduction helps the right customers find you." action={!editing && <><Link className="button button-secondary" to={`/profile/${currentUser?.id}`}>View public profile</Link><Button variant="secondary" onClick={() => setEditing(true)}>Edit profile</Button></>} />
      <section className="profile-hero-card"><div className="profile-cover" /><div className="profile-hero-details"><ProfileAvatar src={currentUser?.avatar} name={currentUser?.name} className="workspace-profile-avatar" /><div><span className="eyebrow">{currentUser?.category || 'Independent business'}</span><h2>{currentUser?.businessName || currentUser?.name}</h2><span className="business-location"><MapPin size={14} /> {currentUser?.location || 'Add your location'}</span></div><span className="profile-rating"><Star size={14} fill="currentColor" /> {currentUser?.rating || 'New'} <small>· {currentUser?.reviews || 0} reviews</small></span></div></section>
      {editing && <form className="panel profile-edit-form" onSubmit={save}><h2>Edit your profile</h2><div className="form-grid"><Field label="Full name" value={form.name} onChange={(value) => setForm({ ...form, name: value })} /><Field label="Business name" value={form.businessName} onChange={(value) => setForm({ ...form, businessName: value })} /><Field label="Category" value={form.category} onChange={(value) => setForm({ ...form, category: value })} /><Field label="Location" value={form.location} onChange={(value) => setForm({ ...form, location: value })} /><Field label="Skills (comma separated)" value={form.skills} onChange={(value) => setForm({ ...form, skills: value })} /><Field label="Tools & technologies" value={form.technologies} onChange={(value) => setForm({ ...form, technologies: value })} /><Field label="Website" value={form.website} onChange={(value) => setForm({ ...form, website: value })} /><label className="field-label form-full">About<textarea rows="4" value={form.about} onChange={(event) => setForm({ ...form, about: event.target.value })} /></label></div><div className="dialog-actions"><Button type="button" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button><Button type="submit">Save changes</Button></div></form>}
      <div className="profile-content-grid"><section className="panel"><div className="panel-heading"><h2>About {currentUser?.businessName || 'the business'}</h2></div><p>{currentUser?.about || 'Add a short introduction to help customers understand what you do.'}</p><h3 className="profile-subhead">What we’re good at</h3><div className="technology-tags">{currentUser?.skills?.map((skill) => <span key={skill}>{skill}</span>)}</div><h3 className="profile-subhead">Tools & technologies</h3><div className="technology-tags">{currentUser?.technologies?.map((tool) => <span key={tool}>{tool}</span>)}</div></section><section className="panel profile-counts"><div><strong>{services.length}</strong><span>Services</span></div><div><strong>{projects.length}</strong><span>Projects</span></div><div><strong>{currentUser?.reviews || 0}</strong><span>Reviews</span></div></section></div>
      <div className="section-heading profile-section-heading"><div><h2>Selected work</h2><p>A few projects we’re proud of.</p></div><Link to="/business/projects" className="inline-link">All projects <ArrowRight size={14} /></Link></div>
      <div className="portfolio-grid">{projects.map((project) => <article className="portfolio-card" key={project.id}><img className="portfolio-image" src={project.image} alt="" /><div className="portfolio-content"><span className="eyebrow">{project.category}</span><h2>{project.title}</h2><p>{project.description}</p></div></article>)}</div>
      <div className="section-heading profile-section-heading"><div><h2>Services</h2><p>Ways we can work together.</p></div></div><div className="service-grid">{services.map((service) => <ServiceCard service={service} compact key={service.id} />)}</div>
    </div>
  )
}

export function CustomerProfilePage() {
  const { currentUser, updateProfile, store } = useApp()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(currentUser?.name || '')
  const [location, setLocation] = useState(currentUser?.location || '')
  const [about, setAbout] = useState(currentUser?.about || '')
  const [interests, setInterests] = useState(currentUser?.interestedServices?.join(', ') || '')
  const [technologies, setTechnologies] = useState(currentUser?.technologies?.join(', ') || '')

  async function save(event) {
    event.preventDefault()
    const saved = await updateProfile({ name, location, about, interestedServices: interests.split(',').map((item) => item.trim()).filter(Boolean), technologies: technologies.split(',').map((item) => item.trim()).filter(Boolean) })
    if (!saved) return
    setEditing(false)
    toast.success('Profile updated.')
    toast.success('Profile updated.')
  }

  return (
    <div>
      <PageHeading eyebrow="YOUR PROFILE" title="My profile" description="A little context helps businesses make a better first introduction." action={!editing && <><Link className="button button-secondary" to={`/profile/${currentUser?.id}`}>View public profile</Link><Button variant="secondary" onClick={() => setEditing(true)}>Edit profile</Button></>} />
      {editing && <form className="panel profile-edit-form" onSubmit={save}><h2>Your details</h2><div className="form-grid"><Field label="Full name" value={name} onChange={setName} /><Field label="Location" value={location} onChange={setLocation} /><Field label="Interested services" value={interests} onChange={setInterests} /><Field label="Preferred technologies" value={technologies} onChange={setTechnologies} /><label className="field-label form-full">About<textarea rows="4" value={about} onChange={(event) => setAbout(event.target.value)} /></label></div><div className="dialog-actions"><Button type="button" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button><Button type="submit">Save profile</Button></div></form>}
      <div className="public-customer-card panel"><ProfileAvatar src={currentUser?.avatar} name={currentUser?.name} className="customer-profile-avatar" /><div><span className="eyebrow">CUSTOMER PROFILE</span><h2>{currentUser?.name}</h2><span className="business-location"><MapPin size={14} /> {currentUser?.location || 'Location not set'}</span><p>{currentUser?.about || 'Add a little about yourself and the projects you are excited to work on.'}</p><div className="technology-tags">{currentUser?.interestedServices?.map((item) => <span key={item}>{item}</span>)}{currentUser?.technologies?.map((item) => <span key={item}>{item}</span>)}</div></div></div>
      <div className="section-heading profile-section-heading"><div><h2>Saved services</h2><p>Good options you’d like to come back to.</p></div></div><div className="service-grid">{store.services.filter((service) => store.savedServices.includes(service.id)).map((service) => <ServiceCard service={service} compact key={service.id} />)}</div>
    </div>
  )
}

export function PublicProfilePage() {
  const { id } = useParams()
  const { currentUser, store, getPublicProfile, uploadProfileCover, removeProfileCover } = useApp()
  const [profileResult, setProfileResult] = useState(null)
  const loading = profileResult?.id !== id
  const user = loading ? null : profileResult.user
  const [coverFile, setCoverFile] = useState(null)
  const [coverPreview, setCoverPreview] = useState('')
  const [savingCover, setSavingCover] = useState(false)

  useEffect(() => {
    if (!id) return undefined
    let active = true
    getPublicProfile(id).then((profile) => {
      if (active) setProfileResult({ id, user: profile })
      })
    return () => { active = false }
  }, [getPublicProfile, id])

  useEffect(() => {
    if (!coverPreview.startsWith('blob:')) return undefined
    return () => URL.revokeObjectURL(coverPreview)
  }, [coverPreview])

  function chooseCover(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Choose a JPEG, PNG, or WebP image.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Cover image must be 5 MB or smaller.')
      return
    }
    setCoverFile(file)
    setCoverPreview(URL.createObjectURL(file))
  }

  async function saveCover() {
    if (!coverFile || savingCover) return
    setSavingCover(true)
    try {
      const saved = await uploadProfileCover(coverFile)
      if (!saved) return
      setProfileResult({ id, user: saved })
      setCoverFile(null)
      setCoverPreview('')
      toast.success('Cover image saved to your profile.')
    } finally {
      setSavingCover(false)
    }
  }

  async function clearCover() {
    if (savingCover) return
    setSavingCover(true)
    try {
      const saved = await removeProfileCover()
      if (!saved) return
      setProfileResult({ id, user: saved })
      setCoverFile(null)
      setCoverPreview('')
      toast.success('Cover image removed.')
    } finally {
      setSavingCover(false)
    }
  }

  if (!user && loading) return <div className="route-loading"><span className="route-spinner" /> Loading profile...</div>
  if (!user) return <EmptyState icon={Users} title="Profile not found" description="This person may not have a public profile." />
  const projects = store.projects.filter((project) => project.ownerId === user.id)
  const services = store.services.filter((service) => service.businessId === user.id && service.status === 'Active')
  const isOwner = currentUser?.id === user.id
  return (
    <div>
      <section className="public-profile-hero panel">
        <div className="profile-cover public-profile-cover">
          {(coverPreview || user.coverImage) && <img src={coverPreview || user.coverImage} alt={`${user.name}'s profile cover`} />}
          {isOwner && <div className="profile-cover-actions">
            {coverPreview ? <>
              <button type="button" className="button button-secondary" disabled={savingCover} onClick={() => { setCoverFile(null); setCoverPreview('') }}><X size={14} /> Cancel preview</button>
              <button type="button" className="button button-primary" disabled={savingCover} onClick={saveCover}>{savingCover ? 'Saving…' : 'Save cover'}</button>
            </> : <>
              <label className="button button-secondary profile-cover-upload"><ImagePlus size={14} /> {user.coverImage ? 'Change cover' : 'Upload cover'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseCover} /></label>
              {user.coverImage && <button type="button" className="button button-secondary" disabled={savingCover} onClick={clearCover}><Trash2 size={14} /> Remove</button>}
            </>}
          </div>}
        </div>
        <div className="public-profile-body"><ProfileAvatar src={user.avatar} name={user.name} className="public-profile-avatar" /><div><span className="eyebrow">{user.role === 'Business' ? user.category || 'Independent business' : 'FOLIO COMMUNITY'}</span><h1>{user.businessName || user.name}</h1><p className="business-location"><MapPin size={14} /> {user.location || 'Remote'}</p><p>{user.about}</p><div className="technology-tags">{user.skills?.map((skill) => <span key={skill}>{skill}</span>)}</div></div></div>
      </section>
      {user.role === 'Business' ? <><div className="section-heading profile-section-heading"><div><h2>Services</h2><p>Thoughtful ways to work together.</p></div></div><div className="service-grid">{services.map((service) => <ServiceCard service={service} compact key={service.id} />)}</div></> : null}
      <div className="section-heading profile-section-heading"><div><h2>Selected projects</h2><p>Work and collaborations.</p></div></div><div className="portfolio-grid">{projects.map((project) => <article className="portfolio-card" key={project.id}><img className="portfolio-image" src={project.image} alt="" /><div className="portfolio-content"><span className="eyebrow">{project.category}</span><h2>{project.title}</h2><p>{project.description}</p></div></article>)}</div>
      <PageBackButton />
    </div>
  )
}

function Field({ label, value, onChange }) {
  return <label className="field-label">{label}<input value={value || ''} onChange={(event) => onChange(event.target.value)} /></label>
}
