import { useMemo, useState } from 'react'
import {
  ArrowRight, Activity, Bell, Compass, Eye, FolderKanban, Layers3, TrendingUp,
  MessageSquare, Plus, UserRound, Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Cell, Pie, PieChart, ResponsiveContainer, Tooltip,
} from 'recharts'
import { toast } from 'sonner'
import { useApp } from '../context/useApp'
import { Button, ConfirmDialog, EmptyState, PageHeading, ProfileAvatar, StatCard } from '../components/Ui'

export function BusinessDashboard() {
  const { currentUser, store } = useApp()
  const services = useMemo(
    () => store.services.filter((service) => service.businessId === currentUser?.id),
    [store.services, currentUser?.id],
  )
  const projects = useMemo(
    () => store.projects.filter((project) => project.ownerId === currentUser?.id),
    [store.projects, currentUser?.id],
  )
  const activeServices = services.filter((service) => service.status === 'Active').length
  const messages = store.conversations
  const summary = store.summary || {}
  const recentActivity = useMemo(() => [
    ...services.map((service) => ({
      id: `service:${service.id}`,
      title: `Service updated: ${service.title}`,
      description: service.status === 'Active' ? 'Your service is published.' : `Current status: ${service.status}.`,
      date: service.updatedAt || service.createdAt,
      icon: Layers3,
      tone: '',
    })),
    ...projects.map((project) => ({
      id: `project:${project.id}`,
      title: `Project updated: ${project.title}`,
      description: 'Portfolio project saved to your account.',
      date: project.updatedAt || project.createdAt,
      icon: FolderKanban,
      tone: 'activity-icon-blue',
    })),
    ...messages.map((conversation) => ({
      id: `conversation:${conversation.id}`,
      title: `Message from ${conversation.participantName}`,
      description: conversation.lastMessage,
      date: conversation.lastMessageAt,
      icon: MessageSquare,
      tone: 'activity-icon-green',
    })),
  ]
    .filter((activity) => activity.date && Number.isFinite(Date.parse(activity.date)))
    .sort((left, right) => Date.parse(right.date) - Date.parse(left.date))
    .slice(0, 4)
    .map((activity) => ({
      ...activity,
      dateTime: activity.date,
      dateLabel: new Intl.DateTimeFormat().format(Date.parse(activity.date)),
    })), [services, projects, messages])
  const categoryData = useMemo(() => {
    const colors = ['#6954d9', '#8573e4', '#a99bed', '#c9c0f5']
    const counts = services.reduce((result, service) => {
      result[service.category] = (result[service.category] || 0) + 1
      return result
    }, {})
    return Object.entries(counts)
      .sort((left, right) => right[1] - left[1])
      .slice(0, 4)
      .map(([name, value], index) => ({ name, value, color: colors[index] }))
  }, [services])

  return (
    <div className="business-overview">
      <span className="overview-orbit overview-orbit-one" aria-hidden="true" />
      <span className="overview-orbit overview-orbit-two" aria-hidden="true" />
      <PageHeading eyebrow="BUSINESS WORKSPACE" title={`Good morning, ${currentUser?.name?.split(' ')[0] || 'there'} ✨`} description="Here’s what’s happening with your business this week." action={<Link className="button button-primary" to="/business/services/add"><Plus size={16} /> Add a service</Link>} />
      <div className="stat-grid">
        <StatCard icon={Layers3} label="Total services" value={summary.totalServices ?? services.length} change="In your workspace" />
        <StatCard icon={Eye} label="Active services" value={summary.activeServices ?? activeServices} change="Visible to clients" tone="blue" />
        <StatCard icon={MessageSquare} label="Total messages" value={summary.messages ?? messages.length} change="Across conversations" tone="orange" />
        <StatCard icon={FolderKanban} label="Total projects" value={projects.length} tone="green" />
      </div>

      <div className="dashboard-panels">
        <section className="panel analytics-panel">
          <div className="panel-heading"><div><h2>Engagement overview</h2><p>Live totals from your account</p></div><Eye size={18} /></div>
          <div className="dashboard-insights">
            <div><span>Service views</span><strong>{summary.serviceViews || 0}</strong></div>
            <div><span>Profile views</span><strong>{summary.profileViews || 0}</strong></div>
            <div><span>Unread messages</span><strong>{summary.unreadMessages || 0}</strong></div>
          </div>
        </section>
        <section className="panel category-analytics">
          <div className="panel-heading"><div><h2>Who’s finding you</h2><p>Interest by service category</p></div><button className="icon-button"><TrendingUp size={17} /></button></div>
          <div className="donut-wrap">
            {categoryData.length > 0 && <ResponsiveContainer width="100%" height={190}><PieChart><Pie data={categoryData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={80} paddingAngle={4} stroke="none">{categoryData.map((item) => <Cell fill={item.color} key={item.name} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer>}
            <div className="donut-center"><strong>{services.length}</strong><small>services</small></div>
          </div>
          <div className="category-legend">{categoryData.map((item) => <span key={item.name}><i style={{ background: item.color }} />{item.name}<b>{item.value}</b></span>)}</div>
        </section>
      </div>

      <div className="dashboard-panels dashboard-lower">
        <section className="panel">
          <div className="panel-heading"><div><h2>Recent enquiries</h2><p>Keep the conversation moving</p></div><Link to="/messages" className="inline-link">View messages <ArrowRight size={14} /></Link></div>
          <div className="recent-list">
            {store.conversations.slice(0, 3).map((conversation) => (
              <Link to="/messages" className="recent-row" key={conversation.id}>
                <ProfileAvatar src={conversation.avatar} name={conversation.participantName} className="recent-enquiry-avatar" />
                <div><strong>{conversation.participantName}</strong><p>{conversation.lastMessage}</p></div>
                {conversation.unread > 0 && <span className="unread-dot" />}
              </Link>
            ))}
          </div>
        </section>
        <section className="panel quick-actions-panel">
          <div className="panel-heading"><div><h2>Quick actions</h2><p>Pick up where you left off</p></div></div>
          <Link to="/business/services/add" className="quick-action"><span className="quick-action-icon violet-soft"><Plus size={17} /></span><span><b>Publish a service</b><small>Show customers what you do</small></span><ArrowRight size={16} /></Link>
          <Link to="/business/projects" className="quick-action"><span className="quick-action-icon blue-soft"><FolderKanban size={17} /></span><span><b>Add portfolio work</b><small>Give your profile more color</small></span><ArrowRight size={16} /></Link>
          <Link to="/business/profile" className="quick-action"><span className="quick-action-icon orange-soft"><Users size={17} /></span><span><b>Update your profile</b><small>Make a great first impression</small></span><ArrowRight size={16} /></Link>
        </section>
      </div>
      <section className="panel activity-panel">
        <div className="panel-heading"><div><h2>Recent activity</h2><p>Latest updates from your account</p></div><Activity size={18} /></div>
        {recentActivity.length ? <div className="activity-list">
          {recentActivity.map(({ id, title, description, dateTime, dateLabel, icon: Icon, tone }) => (
            <div className="activity-item" key={id}><span className={`activity-icon ${tone}`}><Icon size={15} /></span><span><b>{title}</b><small>{description}</small></span><time dateTime={dateTime}>{dateLabel}</time></div>
          ))}
        </div> : <p className="empty-message-state">New projects, services, and messages will appear here.</p>}
      </section>
    </div>
  )
}

export function CustomerDashboard() {
  const { currentUser } = useApp()
  const links = [
    { title: 'Explore Services', description: 'Browse professional services.', path: '/customer/explore', icon: Compass, tone: 'violet' },
    { title: 'Find Businesses', description: 'Meet skilled independent teams.', path: '/customer/businesses', icon: Users, tone: 'blue' },
    { title: 'My Profile', description: 'Keep your details up to date.', path: '/customer/profile', icon: UserRound, tone: 'orange' },
    { title: 'Messages', description: 'Continue a conversation.', path: '/messages', icon: MessageSquare, tone: 'green' },
    { title: 'Notifications', description: 'See recent updates.', path: '/notifications', icon: Bell, tone: 'pink' },
  ]

  return (
    <div className="business-overview customer-overview">
      <span className="overview-orbit overview-orbit-one" aria-hidden="true" />
      <span className="overview-orbit overview-orbit-two" aria-hidden="true" />
      <PageHeading eyebrow="CLIENT WORKSPACE" title={`Welcome, ${currentUser?.name?.split(' ')[0] || 'there'}.`} description="Choose where you’d like to start. Your client workspace is ready." />
      <div className="client-shortcuts">
        {links.map(({ title, description, path, icon: Icon, tone }) => (
          <Link className="client-shortcut panel" to={path} key={title}>
            <span className={`client-shortcut-icon tone-${tone}`}><Icon size={20} /></span>
            <span><b>{title}</b><small>{description}</small></span>
            <ArrowRight size={17} />
          </Link>
        ))}
      </div>
    </div>
  )
}

export function ProjectsPage() {
  const { currentUser, store, createProject, updateProject, deleteProject, uploadImage } = useApp()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingProject, setEditingProject] = useState(null)
  const [detailsProject, setDetailsProject] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [saving, setSaving] = useState(false)
  const projects = store.projects.filter((project) => project.ownerId === currentUser?.id)

  async function submitProject(event) {
    event.preventDefault()
    if (saving) return
    setSaving(true)
    const formData = new FormData(event.currentTarget)
    const project = Object.fromEntries(formData.entries())
    project.technologies = project.technologies.split(',').map((item) => item.trim()).filter(Boolean)
    try {
      project.imageMetadata = JSON.parse(project.imageMetadata || 'null')
    } catch {
      toast.error('The uploaded image information is invalid. Please upload the image again.')
      setSaving(false)
      return
    }

    try {
      const saved = editingProject
        ? await updateProject(editingProject.id, project)
        : await createProject(project)
      if (!saved) return
      setDialogOpen(false)
      setEditingProject(null)
      toast.success(editingProject ? 'Project updated.' : 'Project added to your portfolio.')
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    const deleted = await deleteProject(deleteTarget.id)
    if (!deleted) return
    setDeleteTarget(null)
    toast.success('Project deleted.')
  }

  return (
    <div>
      <PageHeading eyebrow="YOUR WORK, YOUR STORY" title="My projects" description="Show the work you’ve already brought into the world." action={<Button onClick={() => { setEditingProject(null); setDialogOpen(true) }}><Plus size={16} /> Add a project</Button>} />
      {projects.length ? (
        <div className="portfolio-grid">
          {projects.map((project) => <article className="portfolio-card" key={project.id}>
            <img className="portfolio-image" src={project.image} alt="" />
            <div className="portfolio-content"><div className="portfolio-tags"><span>{project.category}</span><span>{project.type}</span></div><h2>{project.title}</h2><p>{project.description}</p><div className="technology-tags">{project.technologies?.map((technology) => <span key={technology}>{technology}</span>)}</div><div className="portfolio-footer"><small>{project.role}</small>{project.liveUrl && <a href={project.liveUrl} target="_blank" rel="noreferrer">View project <ArrowRight size={13} /></a>}</div><div className="portfolio-footer"><button type="button" className="text-action" onClick={() => setDetailsProject(project)}>View details</button><div className="dialog-actions"><Button type="button" variant="secondary" onClick={() => { setEditingProject(project); setDialogOpen(true) }}>Edit</Button><Button type="button" variant="danger" onClick={() => setDeleteTarget(project)}>Delete</Button></div></div></div>
          </article>)}
        </div>
      ) : <EmptyState icon={FolderKanban} title="Your portfolio is waiting" description="Add a project to show customers the kind of work you love doing." action={<Button onClick={() => { setEditingProject(null); setDialogOpen(true) }}><Plus size={15} /> Add your first project</Button>} />}
      {dialogOpen && <ProjectDialog project={editingProject} saving={saving} uploadImage={uploadImage} onClose={() => { setDialogOpen(false); setEditingProject(null) }} onSubmit={submitProject} />}
      {detailsProject && <ProjectDetailsDialog project={detailsProject} onClose={() => setDetailsProject(null)} />}
      <ConfirmDialog open={Boolean(deleteTarget)} title="Delete this project?" description={`“${deleteTarget?.title}” will be permanently removed from your portfolio.`} confirmLabel="Delete project" onCancel={() => setDeleteTarget(null)} onConfirm={confirmDelete} />
    </div>
  )
}

function ProjectDialog({ project, saving, uploadImage, onClose, onSubmit }) {
  const [image, setImage] = useState(project?.image || '')
  const [imageMetadata, setImageMetadata] = useState(project?.imageMetadata || null)
  const [uploadingImage, setUploadingImage] = useState(false)

  async function uploadSelectedImage(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setUploadingImage(true)
    try {
      const uploaded = await uploadImage(file, 'project')
      if (uploaded) {
        setImage(uploaded.url)
        setImageMetadata(uploaded)
        toast.success('Project image uploaded.')
      }
    } finally {
      setUploadingImage(false)
      event.target.value = ''
    }
  }

  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <form className="form-dialog project-dialog" onSubmit={onSubmit}>
        <div className="dialog-heading"><div><span className="eyebrow">PORTFOLIO</span><h2>{project ? 'Edit project' : 'Add a project'}</h2></div><button type="button" className="icon-button" onClick={onClose}>×</button></div>
        <div className="form-grid">
          <label className="field-label form-full">Project title<input name="title" required maxLength="120" defaultValue={project?.title || ''} placeholder="e.g. Summit — a calmer way to plan" /></label>
          <label className="field-label">Category<input name="category" required maxLength="80" defaultValue={project?.category || ''} placeholder="Product Design" /></label>
          <label className="field-label">Project type<input name="type" maxLength="80" defaultValue={project?.type || ''} placeholder="Mobile app" /></label>
          <label className="field-label form-full">Description<textarea name="description" rows="3" required maxLength="3000" defaultValue={project?.description || ''} placeholder="What did you make?" /></label>
          <label className="field-label form-full">Technologies<input name="technologies" defaultValue={project?.technologies?.join(', ') || ''} placeholder="Figma, Research, Prototyping" /><small>Separate technologies with commas.</small></label>
          <label className="field-label">Your role<input name="role" maxLength="120" defaultValue={project?.role || ''} placeholder="Lead designer" /></label>
          <label className="field-label">Budget (INR)<input name="budget" type="number" min="0" step="0.01" defaultValue={project?.budget ?? ''} placeholder="Optional" /></label>
          <label className="field-label form-full">Upload project image<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploadingImage || saving} onChange={uploadSelectedImage} /><small>JPEG, PNG, or WebP; maximum 5 MB. Cloudinary credentials are required for upload.</small></label>
          <label className="field-label form-full">Project image URL<input name="image" type="url" value={image} onChange={(event) => { setImage(event.target.value); if (event.target.value !== imageMetadata?.url) setImageMetadata(null) }} placeholder="https://..." /></label>
          <input type="hidden" name="imageMetadata" value={JSON.stringify(imageMetadata)} />
          {image && <img className="form-image-preview form-full" src={image} alt="Project preview" />}
          <label className="field-label">Live demo URL<input name="liveUrl" type="url" maxLength="2048" defaultValue={project?.liveUrl || ''} placeholder="https://..." /></label>
          <label className="field-label">GitHub URL<input name="githubUrl" type="url" maxLength="2048" defaultValue={project?.githubUrl || ''} placeholder="https://github.com/..." /></label>
        </div>
        <div className="dialog-actions"><Button type="button" variant="secondary" onClick={onClose} disabled={saving || uploadingImage}>Cancel</Button><Button type="submit" disabled={saving || uploadingImage}>{saving ? 'Saving…' : project ? 'Save changes' : 'Add project'}</Button></div>
      </form>
    </div>
  )
}

function ProjectDetailsDialog({ project, onClose }) {
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="form-dialog project-dialog" role="dialog" aria-modal="true" aria-labelledby="project-details-title">
        <div className="dialog-heading"><div><span className="eyebrow">{project.category || 'PORTFOLIO'}</span><h2 id="project-details-title">{project.title}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close project details">×</button></div>
        {project.image && <img className="form-image-preview" src={project.image} alt="" />}
        <p>{project.description}</p>
        {project.type && <p><strong>Type:</strong> {project.type}</p>}
        {project.role && <p><strong>Role:</strong> {project.role}</p>}
        {project.technologies?.length > 0 && <div className="technology-tags">{project.technologies.map((technology) => <span key={technology}>{technology}</span>)}</div>}
        <div className="dialog-actions">
          {project.liveUrl && <a href={project.liveUrl} target="_blank" rel="noreferrer" className="button button-secondary">Live project</a>}
          {project.githubUrl && <a href={project.githubUrl} target="_blank" rel="noreferrer" className="button button-secondary">GitHub</a>}
          <Button type="button" onClick={onClose}>Close</Button>
        </div>
      </section>
    </div>
  )
}

