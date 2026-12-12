import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowDownRight, ArrowRight, BadgeCheck, BriefcaseBusiness, Check, Clapperboard, Code2,
  Compass, Heart, Layers3, Megaphone, MessageSquareText, Palette, PenLine, ShieldCheck,
  Sparkles, Star, Users, WandSparkles, Zap,
} from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useApp } from '../context/useApp'
import { categories, testimonials } from '../data/mockData'
import { Brand, Button, PageBackButton, ProfileAvatar, ServiceCard } from '../components/Ui'

const categoryIcons = { Palette, Code2, PenLine, Megaphone, Clapperboard, PanelsTopLeft: Layers3 }

export function IntroPage() {
  const navigate = useNavigate()
  const reduceMotion = useReducedMotion()
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const fadeTimer = globalThis.setTimeout(() => setLeaving(true), 2250)
    const navigationTimer = globalThis.setTimeout(() => navigate('/login', { replace: true }), 2650)
    return () => {
      globalThis.clearTimeout(fadeTimer)
      globalThis.clearTimeout(navigationTimer)
    }
  }, [navigate])

  return (
    <AnimatePresence>
      <motion.main
        className="intro-screen"
        initial={{ opacity: 0, scale: 1.02 }}
        animate={leaving ? { opacity: 0, scale: reduceMotion ? 1 : 1.035 } : { opacity: 1, scale: 1 }}
        transition={{ duration: leaving ? 0.35 : 0.8, ease: 'easeOut' }}
      >
        <div className="intro-noise" />
        <motion.div
          className="intro-orbit"
          animate={{ rotate: reduceMotion ? 0 : 360 }}
          transition={reduceMotion ? { duration: 0 } : { duration: 22, repeat: Infinity, ease: 'linear' }}
        >
          <span className="intro-orbit-dot" />
          <span className="intro-orbit-line" />
        </motion.div>
        <motion.div
          className="intro-floating-card intro-card-brief"
          initial={{ opacity: 0, x: -24, y: 12 }}
          animate={{ opacity: 1, x: 0, y: reduceMotion ? 0 : [0, -8, 0] }}
          transition={{ duration: 0.7, delay: 0.35, y: reduceMotion ? { duration: 0 } : { duration: 4, repeat: Infinity, ease: 'easeInOut' } }}
        >
          <span className="intro-floating-icon"><Palette size={18} /></span>
          <span><b>Brand identity</b><small>Creative project</small></span>
          <span className="intro-card-status">Active</span>
        </motion.div>
        <motion.div
          className="intro-floating-card intro-card-profile"
          initial={{ opacity: 0, x: 24, y: 12 }}
          animate={{ opacity: 1, x: 0, y: reduceMotion ? 0 : [0, 8, 0] }}
          transition={{ duration: 0.7, delay: 0.55, y: reduceMotion ? { duration: 0 } : { duration: 4.5, repeat: Infinity, ease: 'easeInOut' } }}
        >
          <span className="intro-floating-icon"><Code2 size={18} /></span>
          <span><b>Freelance profile</b><small>Ready to collaborate</small></span>
          <BadgeCheck size={18} className="intro-card-check" />
        </motion.div>
        <motion.div
          className="intro-lockup"
          initial={{ opacity: 0, y: 18, scale: 0.82 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 150, damping: 17, delay: 0.15 }}
        >
          <motion.div
            className="intro-mark-glow"
            animate={reduceMotion ? { scale: 1 } : { scale: [1, 1.07, 1], boxShadow: ['0 0 30px #c7b9ff66', '0 0 65px #c7b9ffaa', '0 0 30px #c7b9ff66'] }}
            transition={reduceMotion ? { duration: 0 } : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
          >
            <BriefcaseBusiness size={38} strokeWidth={1.7} />
          </motion.div>
          <h1>FREELANCER MANAGEMENT PLATFORM</h1>
          <p>Connect. Collaborate. Create Opportunities.</p>
        </motion.div>
        <motion.div className="intro-progress" initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 2.35, ease: 'linear' }} />
      </motion.main>
    </AnimatePresence>
  )
}

export function LandingPage() {
  const { store } = useApp()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const featured = store.services.filter((service) => service.status === 'Active').slice(0, 3)
  const businesses = store.users.filter((user) => user.role === 'Business').slice(0, 4)

  function searchServices(event) {
    event.preventDefault()
    navigate(`/customer/explore?search=${encodeURIComponent(query)}`)
  }

  return (
    <div className="landing-page">
      <header className="public-nav">
        <div className="public-nav-inner">
          <Brand />
          <nav className="public-links" aria-label="Main navigation">
            <a href="#home" className="public-link-active">Home</a>
            <a href="#services">Explore services</a>
            <a href="#businesses">Find businesses</a>
            <a href="#how-it-works">How it works</a>
          </nav>
          <div className="public-nav-actions">
            <Link to="/login" className="nav-login">Log in</Link>
            <Link to="/login" className="button button-primary nav-get-started">Get started <ArrowRight size={15} /></Link>
          </div>
        </div>
      </header>

      <main>
        <section className="hero-section" id="home">
          <div className="hero-glow hero-glow-one" />
          <div className="hero-glow hero-glow-two" />
          <div className="hero-inner">
            <motion.div className="hero-copy" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55 }}>
              <span className="hero-kicker"><span className="live-dot" /> A better way to find your people</span>
              <h1>Find the right service.<br /><span>Bring your ideas to life.</span></h1>
              <p>Meet independent professionals who care about the details. Discover great work, start a conversation, and make something meaningful.</p>
              <form className="hero-search" onSubmit={searchServices}>
                <Compass size={19} />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try “brand identity” or “web design”" aria-label="Search services" />
                <button type="submit">Explore <ArrowRight size={16} /></button>
              </form>
              <div className="hero-search-tags">
                <span>Popular:</span>
                {['Branding', 'Web development', 'Copywriting'].map((tag) => (
                  <button type="button" key={tag} onClick={() => { setQuery(tag); navigate(`/customer/explore?search=${encodeURIComponent(tag)}`) }}>{tag}</button>
                ))}
              </div>
              <div className="hero-proof">
                <div className="avatar-stack">
                  {businesses.map((user) => <ProfileAvatar src={user.avatar} name={user.name} className="hero-business-avatar" key={user.id} />)}
                  <span>+{store.users.filter((user) => user.role === 'Business').length}</span>
                </div>
                <div><div className="proof-stars"><Users size={13} /> {store.users.filter((user) => user.role === 'Business').length} businesses</div><small>Independent people ready to collaborate</small></div>
              </div>
            </motion.div>

            <motion.div className="hero-art" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.1 }}>
              <div className="hero-visual-main">
                <img src="https://images.unsplash.com/photo-1558655146-9f40138edfeb?auto=format&fit=crop&w=1200&q=88" alt="Colorful product design work on a desk" />
                <div className="hero-art-overlay">
                  <span className="art-chip"><Sparkles size={13} /> Curated talent</span>
                  <h3>Good work starts<br />with a good match.</h3>
                </div>
              </div>
              <div className="floating-review">
                <div className="floating-review-top"><span className="review-check"><BadgeCheck size={16} /></span><span>Great collaboration</span></div>
                <p>“A genuinely thoughtful partner from day one.”</p>
                <div className="floating-user"><img src={testimonials[0].avatar} alt="" /><span><b>Avery J.</b><small>Verified customer</small></span><span className="proof-stars"><Star size={12} fill="currentColor" /> 5.0</span></div>
              </div>
              <div className="hero-mini-card"><span className="mini-icon"><Zap size={17} /></span><span><b>3,200+</b><small>good people, ready</small></span></div>
              <div className="hero-art-dot" />
            </motion.div>
          </div>
          <div className="hero-bottom-line"><span>Independent work, built on trust</span><ArrowDownRight size={16} /></div>
        </section>

        <section className="section-wrap category-section">
          <div className="section-heading">
            <div><span className="eyebrow">A little inspiration</span><h2>Find your next <em>great thing.</em></h2></div>
            <Link to="/customer/explore" className="inline-link">Browse all services <ArrowRight size={16} /></Link>
          </div>
          <div className="category-grid">
            {categories.map((category) => {
              const Icon = categoryIcons[category.icon] || Layers3
              return (
                <Link to={`/customer/explore?category=${encodeURIComponent(category.name)}`} className="category-card" key={category.name}>
                  <span className={`category-icon category-${category.color}`}><Icon size={20} /></span>
                  <strong>{category.name}</strong>
                  <small>{category.count}</small>
                  <ArrowRight className="category-arrow" size={16} />
                </Link>
              )
            })}
          </div>
        </section>

        <section className="section-wrap featured-section" id="services">
          <div className="section-heading">
            <div><span className="eyebrow">Handpicked for you</span><h2>Work worth <em>talking about.</em></h2></div>
            <Link to="/customer/explore" className="inline-link">Explore services <ArrowRight size={16} /></Link>
          </div>
          <div className="service-grid">
            {featured.map((service) => <ServiceCard service={service} key={service.id} />)}
          </div>
        </section>

        <section className="section-wrap people-section" id="businesses">
          <div className="people-copy">
            <span className="eyebrow">Good people. Great work.</span>
            <h2>Meet the people<br />behind the <em>pixels.</em></h2>
            <p>Small teams, independent thinkers, and specialists who bring their whole selves to the work.</p>
            <Link to="/customer/businesses" className="button button-secondary">Find your collaborator <ArrowRight size={16} /></Link>
          </div>
          <div className="people-grid">
            {businesses.map((user, index) => (
              <Link to={`/profile/${user.id}`} className={`person-card person-card-${index + 1}`} key={user.id}>
                <ProfileAvatar src={user.avatar} name={user.name} className="person-card-avatar" />
                <div className="person-info"><span>{user.businessName}</span><b>{user.name}</b><small><Star size={12} fill="currentColor" /> {user.rating} · {user.reviews} reviews</small></div>
              </Link>
            ))}
            <div className="people-floating-note"><Users size={16} /><span>Independent by choice,<br /><b>better together.</b></span></div>
          </div>
        </section>

        <section className="steps-section" id="how-it-works">
          <div className="section-wrap">
            <div className="center-heading"><span className="eyebrow">Simple by design</span><h2>From “what if?” to <em>what’s next.</em></h2><p>Less admin, more meaningful work.</p></div>
            <div className="steps-grid">
              {[
                { n: '01', icon: Compass, title: 'Explore a little', text: 'Browse thoughtful services and people who know their craft.' },
                { n: '02', icon: MessageSquareText, title: 'Start a conversation', text: 'Share your idea, ask a question, and find the right fit together.' },
                { n: '03', icon: WandSparkles, title: 'Make it happen', text: 'Set clear expectations and bring something good into the world.' },
              ].map(({ n, icon: Icon, title, text }) => <article className="step-card" key={n}><span className="step-number">{n}</span><Icon size={21} /><h3>{title}</h3><p>{text}</p></article>)}
            </div>
          </div>
        </section>

        <section className="section-wrap values-section">
          <div className="values-copy"><span className="eyebrow">Why use the platform</span><h2>Good work deserves<br />a <em>better place.</em></h2><p>A calmer corner of the internet for people who care about doing thoughtful work together.</p></div>
          <div className="values-list">
            <div><span><ShieldCheck size={19} /></span><section><b>People over platforms</b><p>Real profiles, direct conversations, and room to work your way.</p></section></div>
            <div><span><Heart size={19} /></span><section><b>Independent by design</b><p>Built to help small businesses and independent talent thrive.</p></section></div>
            <div><span><BriefcaseBusiness size={19} /></span><section><b>Clear from the start</b><p>Services, expectations, and next steps stay easy to understand.</p></section></div>
          </div>
        </section>

        <section className="section-wrap testimonial-section">
          <div className="testimonial-quote"><span className="eyebrow">Notes from the community</span><div className="quote-stars">★★★★★</div><blockquote>“The best part wasn’t just the work. It was finding someone who cared about the why as much as the what.”</blockquote><div className="testimonial-person"><img src={testimonials[1].avatar} alt="" /><span><b>{testimonials[1].name}</b><small>{testimonials[1].company}</small></span></div></div>
          <div className="testimonial-aside"><span className="quote-mark">“</span><p>{testimonials[0].quote}</p><div className="testimonial-person"><img src={testimonials[0].avatar} alt="" /><span><b>{testimonials[0].name}</b><small>{testimonials[0].company}</small></span></div></div>
        </section>

        <section className="cta-section">
          <div className="cta-inner"><span className="cta-spark"><Sparkles size={18} /></span><h2>Your next great collaboration<br />is one conversation away.</h2><p>Bring your idea. Find your people.</p><Link to="/login" className="button button-light">Get started <ArrowRight size={16} /></Link><span className="cta-ornament" /></div>
        </section>
      </main>
      <footer className="public-footer">
        <div className="footer-main section-wrap"><div><Brand /><p>Good work starts with good people.</p></div><div className="footer-links"><a href="#services">Explore services</a><a href="#businesses">Find businesses</a><Link to="/login">Get started</Link></div><div className="footer-social"><span>© 2025 Freelancer Management Platform</span><span>Made for people who make things.</span></div></div>
      </footer>
    </div>
  )
}

export function LoginPage() {
  const { signInWithPassword, registerWithPassword } = useApp()
  const navigate = useNavigate()
  const [isRegistering, setIsRegistering] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)
    const user = isRegistering
      ? await registerWithPassword({ name, email, password })
      : await signInWithPassword({ email, password })
    setLoading(false)

    if (!user) {
      setError(isRegistering
        ? 'Account could not be created. Check the notice and try again.'
        : 'Email or password is incorrect.')
      return
    }

    navigate(
      !user.role
        ? '/select-role'
        : user.onboardingCompleted
          ? (user.role === 'Business' ? '/business/dashboard' : '/customer/dashboard')
          : '/onboarding',
      { replace: true },
    )
  }

  return (
    <main className="account-auth-page">
      <div className="auth-backdrop auth-backdrop-left" />
      <div className="auth-backdrop auth-backdrop-right" />
      <section className="account-auth-card">
        <div className="account-auth-brand"><Brand /></div>
        <span className="auth-mark"><BriefcaseBusiness size={20} /></span>
        <p className="eyebrow">WELCOME</p>
        <h1>{isRegistering ? 'Create your account' : 'Welcome back'}</h1>
        <p className="account-auth-description">{isRegistering ? 'Sign up with your name, email, and password.' : 'Sign in with your email and password.'}</p>
        <form className="account-auth-form" onSubmit={submit}>
          {isRegistering && <label className="field-label">Name<input required autoComplete="name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></label>}
          <label className="field-label">Email<input required type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label className="field-label">Password<input required type="password" autoComplete={isRegistering ? 'new-password' : 'current-password'} minLength={isRegistering ? 8 : undefined} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} />{isRegistering && <small>Use at least 8 characters.</small>}</label>
          <button type="submit" className="button button-primary account-auth-submit" disabled={loading}>{loading ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'}</button>
        </form>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="button" className="account-auth-switch" onClick={() => { setIsRegistering((current) => !current); setError('') }} disabled={loading}>{isRegistering ? 'Already have an account? Sign in' : 'New here? Create an account'}</button>
        <p className="account-auth-note">Your profile and account are stored in the workspace database.</p>
        <PageBackButton fallbackPath="/landing" />
      </section>
    </main>
  )
}

export function RoleSelectionPage() {
  const { selectRole } = useApp()
  const navigate = useNavigate()
  const [selected, setSelected] = useState('')

  async function chooseRole(role) {
    setSelected(role)
    const user = await selectRole(role)
    if (!user) return
    navigate(user.onboardingCompleted
      ? (user.role === 'Business' ? '/business/dashboard' : '/customer/dashboard')
      : '/onboarding', { replace: true })
  }

  return (
    <div className="role-page">
      <Brand />
      <div className="role-page-inner">
        <span className="eyebrow">PERSONALIZE YOUR WORKSPACE</span>
        <h1>Choose Your Role</h1>
        <p>Select how you want to use the Freelancer Management Platform.</p>
        <div className="role-choice-grid">
          <motion.article
            className={`role-choice ${selected === 'Business' ? 'role-choice-selected' : ''}`}
            whileHover={{ y: -4 }}
            animate={{ scale: selected === 'Business' ? 1.02 : 1 }}
            onClick={() => setSelected('Business')}
          >
            <span className="role-choice-icon"><BriefcaseBusiness size={23} /></span>
            <span className="role-choice-tag">BUSINESS</span>
            <h2>Business</h2>
            <p>I provide professional services and want to connect with customers.</p>
            <ul><li><Check size={15} /> Create Services</li><li><Check size={15} /> Manage Projects</li><li><Check size={15} /> Receive Customer Enquiries</li><li><Check size={15} /> Connect with Customers</li></ul>
            <Button onClick={(event) => { event.stopPropagation(); chooseRole('Business') }}>Continue as Business <ArrowRight size={16} /></Button>
          </motion.article>
          <motion.article
            className={`role-choice ${selected === 'Customer' ? 'role-choice-selected' : ''}`}
            whileHover={{ y: -4 }}
            animate={{ scale: selected === 'Customer' ? 1.02 : 1 }}
            onClick={() => setSelected('Customer')}
          >
            <span className="role-choice-icon role-choice-customer"><Compass size={23} /></span>
            <span className="role-choice-tag">CLIENT</span>
            <h2>Client</h2>
            <p>I am looking for professional services and talented freelancers.</p>
            <ul><li><Check size={15} /> Explore Services</li><li><Check size={15} /> Find Businesses</li><li><Check size={15} /> Compare Services</li><li><Check size={15} /> Contact Professionals</li></ul>
            <Button variant="secondary" onClick={(event) => { event.stopPropagation(); chooseRole('Customer') }}>Continue as Client <ArrowRight size={16} /></Button>
          </motion.article>
        </div>
      </div>
      <PageBackButton fallbackPath="/landing" />
    </div>
  )
}

export function EntryPage() {
  const { currentUser } = useApp()
  if (currentUser) {
    const destination = !currentUser.role
      ? '/select-role'
      : currentUser.onboardingCompleted
        ? (currentUser.role === 'Business' ? '/business/dashboard' : '/customer/dashboard')
        : '/onboarding'
    return <Navigate to={destination} replace />
  }
  return <IntroPage />
}

export function OnboardingPage() {
  const { currentUser, completeOnboarding } = useApp()
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [form, setForm] = useState({
    name: currentUser?.name || '',
    location: currentUser?.location || '',
    about: currentUser?.about || '',
    businessName: currentUser?.businessName || '',
    category: currentUser?.category || '',
    skills: currentUser?.skills?.join(', ') || '',
    technologies: currentUser?.technologies?.join(', ') || '',
    interestedServices: currentUser?.interestedServices?.join(', ') || '',
    website: currentUser?.website || '',
  })
  const isBusiness = currentUser?.role === 'Business'

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function save() {
    const profile = {
      name: form.name.trim(),
      location: form.location.trim(),
      about: form.about.trim(),
      skills: form.skills.split(',').map((item) => item.trim()).filter(Boolean),
      technologies: form.technologies.split(',').map((item) => item.trim()).filter(Boolean),
      website: form.website.trim(),
      ...(isBusiness
        ? { businessName: form.businessName.trim(), category: form.category.trim() }
        : { interestedServices: form.interestedServices.split(',').map((item) => item.trim()).filter(Boolean) }),
    }
    const user = await completeOnboarding(profile)
    if (!user) return
    toast.success('Profile saved', { description: 'Your details are saved to your account.' })
    navigate(isBusiness ? '/business/dashboard' : '/customer/dashboard')
  }

  return (
    <div className="onboarding-page">
      <Brand />
      <div className="onboarding-wrap">
        <div className="onboarding-progress"><span style={{ width: `${step * 50}%` }} /></div>
        <div className="onboarding-meta"><span>PROFILE SETUP</span><span>STEP {step} OF 2</span></div>
        <h1>{step === 1 ? 'A little about you.' : 'Make it yours.'}</h1>
        <p className="page-description">Help the right people find you and understand what you’re here to do.</p>
        <div className="onboarding-step-list"><span className={step >= 1 ? 'step-done' : ''}>01 <small>About you</small></span><i /><span className={step >= 2 ? 'step-done' : ''}>02 <small>Your focus</small></span></div>
        {step === 1 ? (
          <div className="form-grid">
            <label className="field-label form-full">Full name<input required value={form.name} onChange={(event) => change('name', event.target.value)} placeholder="Your name" /></label>
            <label className="field-label">Email address<input value={currentUser?.email || ''} disabled /><small>Used to sign in to your account.</small></label>
            <label className="field-label">Location<input required value={form.location} onChange={(event) => change('location', event.target.value)} placeholder="City, country" /></label>
            <label className="field-label form-full">A little about you<textarea rows="4" maxLength="500" value={form.about} onChange={(event) => change('about', event.target.value)} placeholder="What are you working on? What do you care about?" /></label>
          </div>
        ) : (
          <div className="form-grid">
            {isBusiness ? (
              <>
                <label className="field-label">Business name<input required value={form.businessName} onChange={(event) => change('businessName', event.target.value)} placeholder="Your studio or business" /></label>
                <label className="field-label">Business category<select required value={form.category} onChange={(event) => change('category', event.target.value)}><option value="">Select a category</option>{categories.map((category) => <option key={category.name}>{category.name}</option>)}</select></label>
                <label className="field-label form-full">Skills<input value={form.skills} onChange={(event) => change('skills', event.target.value)} placeholder="Product design, strategy, research" /><small>Separate each skill with a comma.</small></label>
                <label className="field-label form-full">Tools & technologies<input value={form.technologies} onChange={(event) => change('technologies', event.target.value)} placeholder="Figma, Webflow, React" /></label>
                <label className="field-label form-full">Website URL <span>Optional</span><input type="url" value={form.website} onChange={(event) => change('website', event.target.value)} placeholder="https://yourwebsite.com" /></label>
              </>
            ) : (
              <>
                <label className="field-label form-full">Services you’re interested in<input value={form.interestedServices} onChange={(event) => change('interestedServices', event.target.value)} placeholder="Branding, web design, writing" /><small>Separate each interest with a comma.</small></label>
                <label className="field-label form-full">Technologies you work with<input value={form.technologies} onChange={(event) => change('technologies', event.target.value)} placeholder="Shopify, Figma, React" /></label>
                <label className="field-label form-full">What are you hoping to make? <span>Optional</span><textarea rows="4" value={form.about} onChange={(event) => change('about', event.target.value)} placeholder="Share a little about your next project." /></label>
              </>
            )}
          </div>
        )}
        <div className="onboarding-actions">
          {step === 2 ? <Button variant="secondary" onClick={() => setStep(1)}>Back</Button> : <Link to="/select-role" className="inline-link">Change workspace</Link>}
          {step === 1
            ? <Button onClick={() => { if (!form.name.trim() || !form.location.trim()) { toast.error('Name and location are required.'); return } setStep(2) }}>Continue <ArrowRight size={16} /></Button>
            : <Button onClick={save}>Finish profile <ArrowRight size={16} /></Button>}
        </div>
      </div>
      <PageBackButton fallbackPath="/select-role" />
    </div>
  )
}
