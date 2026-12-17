import { useEffect, useRef, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Activity, Bell, BookOpen, CalendarDays, ChartNoAxesCombined, Check, CheckSquare, CircleHelp, ClipboardList, Clock3, Crown, Eye, EyeOff, Home, LogOut, Menu, MoreHorizontal, Presentation, Search, Settings, Shield, Shuffle, Sparkles, Trash2, Users, UsersRound, X } from 'lucide-react';
import { addPresentationIntern, evaluatePresentation, generateScrumAllocation, getAdvisors, getDays, getHolidays, getInterns, getNotifications, getPresentations, getRequests, getScrumAllocation, removePresentationIntern, schedulePresentation } from './api';
import { hasRole } from './auth/roles';
import { PRESENTATION_STAGES, PRESENTATION_STATUSES, ROLES } from './lib/constants';
import { localDate } from './lib/dates';
import { allowedResultsForStage, statusTone, upcomingWednesdays } from './lib/presentation';
import { getWeekMeta } from './lib/scrum';
import MyHabits from './pages/MyHabits';

const roleMenus = { INTERN: [['Dashboard', Home, '/'], ['Morning session', CalendarDays, '/sessions'], ['Live picker', Shuffle, '/picker'], ['Morning Scrum', UsersRound, '/scrum'], ['Presentation', Presentation, '/presentation'], ['My Habits', CheckSquare, '/habits'], ['My requests', ClipboardList, '/requests']], ADVISOR: [['Dashboard', Home, '/'], ['Morning session', CalendarDays, '/sessions'], ['Live picker', Shuffle, '/picker'], ['Morning Scrum', UsersRound, '/scrum'], ['Presentation', Presentation, '/presentation'], ['Requests', Clock3, '/requests'], ['Analytics', ChartNoAxesCombined, '/analytics']], ADMIN: [['Dashboard', Home, '/'], ['Morning session', CalendarDays, '/sessions'], ['Live picker', Shuffle, '/picker'], ['Morning Scrum', UsersRound, '/scrum'], ['Presentation', Presentation, '/presentation'], ['Schedule', ClipboardList, '/schedule'], ['Requests', Clock3, '/requests'], ['People', Users, '/admin'], ['Analytics', ChartNoAxesCombined, '/analytics']] };
const roleNames = { INTERN: 'Intern', ADVISOR: 'Advisor', ADMIN: 'Administrator' };
export default function App() {
    const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('bridgeonUser') || 'null')); const [menuOpen, setMenuOpen] = useState(false); const [profileOpen, setProfileOpen] = useState(false); const [toast, setToast] = useState(''); const location = useLocation(); const profileRef = useRef(null);
    const days = useQuery({ queryKey: ['days'], queryFn: getDays }).data || []; const requests = useQuery({ queryKey: ['requests'], queryFn: getRequests }).data || []; const advisors = useQuery({ queryKey: ['advisors'], queryFn: getAdvisors }).data || []; const interns = useQuery({ queryKey: ['interns'], queryFn: getInterns }).data || []; const holidays = useQuery({ queryKey: ['holidays'], queryFn: getHolidays }).data || []; const notifications = useQuery({ queryKey: ['notifications'], queryFn: getNotifications }).data || []; const presentations = useQuery({ queryKey: ['presentations'], queryFn: getPresentations }).data || [];
    const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };
    useEffect(() => { setMenuOpen(false); setProfileOpen(false); }, [location.pathname]);
    useEffect(() => {
        if (!profileOpen) return undefined;
        const onPointerDown = (e) => {
            if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
        };
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setProfileOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [profileOpen]);
    const login = (role) => { const next = role === ROLES.INTERN ? { id: 'i1', name: 'Ananya Nair', email: 'ananya.nair@gmail.com', role, advisorId: 'a1' } : role === ROLES.ADVISOR ? { id: 'a1', name: 'Aarav Menon', email: 'aarav.menon@gmail.com', role } : { id: 'admin', name: 'Priya Sharma', email: 'priya.sharma@gmail.com', role }; setUser(next); localStorage.setItem('bridgeonUser', JSON.stringify(next)); };
    const logout = () => { setProfileOpen(false); setUser(null); localStorage.removeItem('bridgeonUser'); };
    const ctx = { user, days, requests, advisors, interns, holidays, notifications, presentations, showToast };
    if (!user) return <Login onLogin={login} />;
    const links = roleMenus[user.role] || roleMenus.INTERN;
    const unreadCount = notifications.filter(n => !n.read && (user.role !== 'INTERN' || n.recipientId === user.id)).length;
    const userInitials = user.name.split(' ').map(v => v[0]).join('');
    const userEmail = user.email || `${user.name.toLowerCase().replace(/\s+/g, '.')}@gmail.com`;
    return <div className="app-shell"><aside className={`sidebar ${menuOpen ? 'open' : ''}`}><div className="brand"><div className="brand-mark"><span>›</span><span>›</span></div><span className="brand-name">bridgeon</span><button className="close-menu" onClick={() => setMenuOpen(false)}><X size={19} /></button></div><div className="side-label">WORKSPACE</div><nav className="side-nav">{links.map(([label, Icon, to]) => <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} title={label}><Icon size={19} /><span>{label}</span></NavLink>)}</nav><div className="sidebar-bottom"><div className="sidebar-help"><CircleHelp size={17} /><span>Need help?</span><small>Visit help centre</small></div></div></aside><div className="main-column"><header className="topbar"><div className="topbar-left"><button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu"><Menu size={20} /></button><div className="topbar-greeting"><span className="topbar-hi">Hi {user.name},</span><h2 className="topbar-title">Welcome To Bridgeon!</h2></div></div><div className="top-actions"><NavLink to="/notifications" className="icon-button bell-button" aria-label="Notifications"><Bell size={20} fill="currentColor" />{unreadCount > 0 && <span className="bell-badge">{unreadCount}</span>}</NavLink><div className="profile-wrap" ref={profileRef}><button type="button" className="profile" onClick={() => setProfileOpen(v => !v)} aria-expanded={profileOpen} aria-haspopup="menu" aria-label="Open profile menu" title={user.name}><div className="avatar">{userInitials}</div></button>{profileOpen && <div className="profile-menu" role="menu" aria-label="Account menu"><div className="profile-menu-head"><div className="avatar">{userInitials}</div><div className="profile-menu-info"><b>{user.name}</b><span>{userEmail}</span><small>{roleNames[user.role]}</small></div></div><div className="profile-menu-divider" /><button type="button" className="profile-logout-btn" role="menuitem" onClick={logout}><LogOut size={16} /><span>Logout</span></button></div>}</div></div></header><main className="content"><Routes><Route path="/" element={<Dashboard {...ctx} />} /><Route path="/sessions" element={<Sessions {...ctx} />} /><Route path="/picker" element={<Picker {...ctx} />} /><Route path="/scrum" element={<MorningScrum {...ctx} />} /><Route path="/presentation" element={<PresentationPage {...ctx} />} /><Route path="/habits" element={user.role === ROLES.INTERN ? <MyHabits user={user} showToast={showToast} /> : <Navigate to="/" replace />} /><Route path="/requests" element={<Requests {...ctx} />} /><Route path="/schedule" element={<Schedule {...ctx} />} /><Route path="/analytics" element={<Analytics {...ctx} />} /><Route path="/admin" element={<Admin {...ctx} />} /><Route path="/notifications" element={<NotificationsPage {...ctx} />} /><Route path="*" element={<Navigate to="/" replace />} /></Routes></main><footer>© 2026 Bridgeon Solutions <span>•</span> Morning Session Hub</footer></div>{menuOpen && <button className="overlay" onClick={() => setMenuOpen(false)} />}{toast && <div className="toast"><Check size={17} />{toast}</div>}</div>
}

function Login({ onLogin }) { const [showPassword, setShowPassword] = useState(false); return <div className="login-page"><div className="login-side"><div className="login-pattern" /><p className="eyebrow">BUILD BETTER HABITS</p><h2>Show up. Share ideas.<br />Grow together.</h2><p>One clear plan for every morning session.</p><div className="login-foot">BRIDGEON <span>•</span> LEARN TOGETHER</div></div><div className="login-card"><h1>Sign In</h1><p className="muted">Enter your credentials to continue</p><label>Email<input type="email" defaultValue="ananya@bridgeon.in" placeholder="you@bridgeon.in" autoComplete="username" /></label><label>Password<div className="password-field"><input type={showPassword ? 'text' : 'password'} defaultValue="morning123" placeholder="Enter your password" autoComplete="current-password" /><button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div></label><button className="forgot-password" type="button">Forgot Password?</button><button className="primary full" onClick={() => onLogin(ROLES.INTERN)}>Sign In</button><p className="register-prompt">Not registered yet? <button type="button">Register now</button></p><div className="demo-login"><span>DEMO ACCESS</span><div><button onClick={() => onLogin(ROLES.INTERN)}>Intern</button><button onClick={() => onLogin(ROLES.ADVISOR)}>Advisor</button><button onClick={() => onLogin(ROLES.ADMIN)}>Admin</button></div></div></div></div> }

function SectionTitle({ icon: Icon, title, subtitle, count, action }) { return <div className="section-title"><div className="title-icon"><Icon size={23} /></div><div className="title-copy"><div className="title-line"><h2>{title}</h2>{count != null && <span className="count-badge">{count}</span>}</div><p>{subtitle}</p></div>{action}</div> }
function Card({ children, className = '' }) { return <section className={`card ${className}`}>{children}</section> }
function Pill({ children, tone = 'blue' }) { return <span className={`pill ${tone}`}>{children}</span> }
function Stat({ icon: Icon, label, value, detail, tone = 'blue' }) { return <div className={`stat-card ${tone}`}><div className="stat-top"><div className="stat-icon"><Icon size={18} /></div>{detail && <span className="stat-detail">{detail}</span>}</div><span className="stat-label">{label}</span><strong>{value}</strong></div> }
function Empty({ icon: Icon = CalendarDays, title, body }) { return <div className="empty-state"><div><Icon size={23} /></div><b>{title}</b><span>{body}</span></div> }
function Dashboard(c) { const { user, days, requests, presentations = [], showToast } = c; const mine = days.flatMap(d => d.slots.filter(s => s.internId === user.id).map(s => ({ ...s, date: d.date, day: d }))); const next = mine[0] || { date: days[1]?.date, type: 'Quote 2', status: 'Assigned', internId: user.id }; const isIntern = user.role === ROLES.INTERN; const pending = requests.filter(r => r.status === 'Pending'); const myPresentation = isIntern ? presentations.find(p => p.internId === user.id) : null; const stages = [PRESENTATION_STAGES.INTERNAL, PRESENTATION_STAGES.MOCK, PRESENTATION_STAGES.TECHSPARK]; const myStageIdx = myPresentation ? stages.indexOf(myPresentation.stage) : -1; const presInternal = presentations.filter(p => p.stage === PRESENTATION_STAGES.INTERNAL).length; const presMock = presentations.filter(p => p.stage === PRESENTATION_STAGES.MOCK).length; const presReady = presentations.filter(p => p.stage === PRESENTATION_STAGES.TECHSPARK && p.status !== PRESENTATION_STATUSES.COMPLETED).length; const presCompleted = presentations.filter(p => p.status === PRESENTATION_STATUSES.COMPLETED).length; return <div className="dashboard-stack"><div className="stats-grid"><Stat icon={CalendarDays} label="TOTAL SESSIONS" value={isIntern ? '3' : '24'} detail="This month" /><Stat icon={Check} label="COMPLETED" value={isIntern ? '1' : '18'} detail="75% overall" tone="green" /><Stat icon={Clock3} label={isIntern ? 'UP NEXT' : 'NEEDS ATTENTION'} value={isIntern ? 'Dec 16' : '6'} detail={isIntern ? 'Tomorrow · 9:30 AM' : 'Across all groups'} tone="pink" /></div>{isIntern ? <><div className="dashboard-grid"><div className="main-stack"><Card className="scheduled-card"><div className="scheduled-banner"><div className="scheduled-icon"><Sparkles size={20} /></div><div><span className="eyebrow">YOUR NEXT SESSION</span><h3>You’re on the schedule <span className="you-tag">YOU</span></h3><p>Your turn is coming up tomorrow. Get ready to share!</p></div><Pill tone="green">Tomorrow</Pill></div><div className="scheduled-details"><div><span>DATE</span><b>{next.date ? formatDate(next.date) : 'Dec 16, 2026'}</b></div><div><span>YOUR SLOT</span><b>{next.type || 'Quote 2'}</b></div><div><span>TIME</span><b>9:30 AM IST</b></div><div><span>ASSIGNED BY</span><b>Aarav Menon</b></div></div><div className="scheduled-actions"><button className="secondary" onClick={() => showToast('Assignment acknowledged')}> <Check size={15} /> Got it</button><button className="text-button" onClick={() => location.href = '/requests'}>Request extension</button><button className="text-button" onClick={() => location.href = '/sessions'}>View session plan <span>→</span></button></div></Card></div><div className="right-stack"><Card className="rotation-card"><SectionTitle icon={Activity} title="My rotation status" subtitle="Your place in the current cycle" /><div className="rotation-progress"><div className="ring"><b>3<small>/8</small></b></div><div><b>In progress</b><p>3 of 8 interns presented</p><Pill tone="green">Your group is active</Pill></div></div><div className="rotation-line"><span>QUEUE POSITION</span><b>#4 of 24</b></div><div className="progress-track"><span style={{ width: '43%' }} /></div><small className="muted">After {user.name}’s group comes Neha’s group</small></Card></div></div>{myPresentation && <Card className="dash-pres-card"><SectionTitle icon={Presentation} title="My presentation" subtitle="TechSpark selection pipeline" action={<Pill tone={statusTone(myPresentation.status)}>{myPresentation.status}</Pill>} /><div className="dash-pres-steps">{stages.map((st, idx) => { const done = myPresentation.status === PRESENTATION_STATUSES.COMPLETED || idx < myStageIdx; const active = myPresentation.status !== PRESENTATION_STATUSES.COMPLETED && idx === myStageIdx; return <div key={st} className={`dash-pres-step ${done ? 'done' : ''} ${active ? 'active' : ''}`}><span className="dash-pres-dot">{done ? <Check size={12} /> : idx + 1}</span><span>{st}</span></div>; })}</div><div className="dash-pres-meta"><div><span>STAGE</span><b>{myPresentation.stage}</b></div><div><span>TOPIC</span><b>{myPresentation.topic || 'Technical Presentation'}</b></div><div><span>{myPresentation.retakeDate ? 'RETAKE DATE' : 'SCHEDULED DATE'}</span><b>{myPresentation.retakeDate ? formatDate(myPresentation.retakeDate) : myPresentation.scheduledDate ? formatDate(myPresentation.scheduledDate) : 'To be scheduled'}</b></div><NavLink className="text-button dash-pres-link" to="/presentation">View details <span>→</span></NavLink></div></Card>}<CalendarCard {...c} /><Card><SectionTitle icon={CalendarDays} title="My upcoming sessions" subtitle="Your next turns in the rotation" count={mine.length || 2} /><div className="session-list">{(mine.length ? mine.slice(0, 3) : [{ date: days[1]?.date, type: 'Quote 2', status: 'Assigned' }, { date: days[4]?.date, type: 'Topic Presentation', status: 'Assigned' }]).map((s, i) => <div className="session-row" key={i}><div className="date-block"><b>{s.date?.slice(-2) || '16'}</b><small>{monthShort(s.date)}</small></div><div className="session-desc"><b>{s.type}</b><small>Bridgeon Morning Session · 9:30 AM</small></div><Pill tone={i ? 'blue' : 'green'}>{i ? 'Upcoming' : 'Tomorrow'}</Pill></div>)}</div></Card></> : (
        <>
            <div className="dashboard-grid">
                <div className="main-stack">
                    <Card className="group-card">
                        <div className="group-head">
                            <div>
                                <span className="eyebrow">YOUR ADVISOR GROUP</span>
                                <h3>{user.role === ROLES.ADMIN ? 'All advisor groups' : 'Aarav Menon’s group'}</h3>
                            </div>
                            <Pill tone="green">Active cycle 04</Pill>
                        </div>
                        <div className="queue-strip">
                            {c.advisors.map((a, i) => (
                                <div className={`queue-group ${i === 0 ? 'selected' : ''}`} key={a.id}>
                                    <div className="queue-number">0{i + 1}</div>
                                    <div>
                                        <b>{a.name}</b>
                                        <small>{i === 0 ? '4/8 presented' : '0/7 presented'}</small>
                                    </div>
                                    <div className="mini-progress">
                                        <i style={{ width: i === 0 ? '50%' : '0%' }} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </Card>
                </div>
                <div className="right-stack">
                    <Card className="rotation-progress-card">
                        <SectionTitle icon={Activity} title="Rotation progress" subtitle="Cycle 04 · All groups" />
                        <div className="big-progress">
                            <b>
                                42 <small>/ 80</small>
                            </b>
                            <span>interns presented</span>
                        </div>
                        <div className="progress-track">
                            <i style={{ width: '52%' }} />
                        </div>
                        <div className="two-metrics">
                            <div>
                                <b>38</b>
                                <small>Pending</small>
                            </div>
                            <div>
                                <b>3</b>
                                <small>Active groups</small>
                            </div>
                        </div>
                    </Card>
                </div>
            </div>
            <Card className="queue-card">
                <SectionTitle
                    icon={Clock3}
                    title="Extension request queue"
                    subtitle="Review requests from your interns"
                    count={pending.length}
                    action={
                        <NavLink className="text-button" to="/requests">
                            View all <span>→</span>
                        </NavLink>
                    }
                />
                {pending.length ? (
                    pending.map((r) => (
                        <div className="request-row" key={r.id}>
                            <div className="avatar small-avatar">
                                {r.internName
                                    .split(' ')
                                    .map((v) => v[0])
                                    .join('')}
                            </div>
                            <div className="request-details">
                                <b>{r.internName}</b>
                                <small>
                                    {r.reason} · {formatDate(r.date)}
                                </small>
                            </div>
                            <Pill tone="amber">{r.extensionsUsed} of 2 used</Pill>
                            <button className="approve-btn" onClick={() => showToast('Request approved')}>
                                Review <span>→</span>
                            </button>
                        </div>
                    ))
                ) : (
                    <Empty icon={Clock3} title="No pending requests" body="All extension requests have been reviewed." />
                )}
            </Card>
            <Card className="dash-pres-card"><SectionTitle icon={Presentation} title="Presentation pipeline" subtitle="TechSpark selection overview across all three stages" action={<NavLink className="text-button" to="/presentation">Manage pipeline <span>→</span></NavLink>} /><div className="dash-pres-stages"><div className="dash-pres-stage blue"><span>INTERNAL</span><strong>{presInternal}</strong><small>Stage 1</small></div><div className="dash-pres-stage purple"><span>MOCK</span><strong>{presMock}</strong><small>Stage 2</small></div><div className="dash-pres-stage teal"><span>TECHSPARK READY</span><strong>{presReady}</strong><small>Wednesdays</small></div><div className="dash-pres-stage green"><span>COMPLETED</span><strong>{presCompleted}</strong><small>Finished</small></div></div></Card><CalendarCard {...c} /></>)}</div> }

function CalendarCard({ user, days, holidays }) { const [view, setView] = useState('Month'); const events = days.slice(0, 7); return <Card className="calendar-card"><div className="calendar-head"><SectionTitle icon={CalendarDays} title="Session calendar" subtitle="Your upcoming morning sessions" /><div className="segmented"><button className={view === 'Month' ? 'on' : ''} onClick={() => setView('Month')}>Month</button><button className={view === 'List' ? 'on' : ''} onClick={() => setView('List')}>List</button></div></div><div className="calendar-month"><button>‹</button><b>{new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(new Date())}</b><button>›</button></div>{view === 'Month' ? <div className="month-grid"><div className="weekday-row">{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div><div className="day-cells">{Array.from({ length: 35 }, (_, i) => { const date = i - 14; const d = new Date(); d.setDate(d.getDate() + date); const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; const event = events.find(e => e.date === key); const holiday = holidays.find(h => h.date === key); const own = event?.slots.some(s => s.internId === user.id); return <div key={i} className={`day-cell ${date < 1 || date > 30 ? 'dim' : ''} ${d.toDateString() === new Date().toDateString() ? 'today' : ''} ${own ? 'own-day' : ''}`}><span>{d.getDate()}</span>{holiday && <i className="holiday-dot" title={holiday.name} />}{event && !holiday && <i className={own ? 'own-dot' : 'session-dot'} title={own ? 'You are scheduled' : 'Session scheduled'} />}</div> })}</div></div> : <div className="calendar-list">{events.map(d => <div key={d.id}><b>{formatDate(d.date)}</b><span>{d.slots.some(s => s.internId === user.id) ? <Pill tone="green">You’re scheduled</Pill> : <Pill>Session scheduled</Pill>}</span></div>)}</div>}<div className="calendar-legend"><span><i className="own-dot" /> Your session</span><span><i className="session-dot" /> Session scheduled</span><span><i className="holiday-dot" /> Holiday</span></div></Card> }

function Sessions({ user, days, showToast }) { const display = days.slice(0, 3); return <><PageHeading eyebrow="YOUR SCHEDULE" title="Morning sessions" subtitle="A clear look at the next three working days." action={<button className="secondary" onClick={() => showToast('Session plan refreshed')}><CalendarDays size={16} /> Calendar view</button>} /><div className="session-days">{display.map((day, index) => <Card className="day-card" key={day.id}><div className="day-card-head"><div className="date-stamp"><b>{localDate(day.date).getDate()}</b><small>{new Intl.DateTimeFormat('en', { month: 'short' }).format(localDate(day.date))}</small></div><div className="day-date"><div><b>{formatDate(day.date)}</b><span> · {new Intl.DateTimeFormat('en', { weekday: 'long' }).format(localDate(day.date))}</span></div><div className="day-tags"><Pill>{index === 0 ? 'Today' : index === 1 ? 'Tomorrow' : `In ${index + 1} days`}</Pill><Pill tone="green">{day.dayType}</Pill></div></div><Pill tone="green">{day.status}</Pill><button className="icon-button"><MoreHorizontal size={18} /></button></div><div className="day-title"><div><h3>Bridgeon Morning Session</h3><p>{day.dayType === 'Random pick day' ? 'Random pick day: Host and 5 quotes picked live' : 'A good morning starts with a good conversation.'}</p></div><div className="day-summary"><b>{day.slots.filter(s => s.internId).length}/{day.slots.length}</b><span>assigned</span><b>{Math.max(0, day.slots.filter(s => s.internId).length - 1)}/{day.slots.length}</b><span>acknowledged</span></div></div><div className="slot-table"><div className="slot-table-head"><span>SESSION SLOT</span><span>ASSIGNED INTERN</span><span>ADVISOR GROUP</span><span>STATUS</span></div>{day.slots.map((s, i) => <div className="slot-line" key={s.id}><div className="slot-name"><span className="slot-num">{String(i + 1).padStart(2, '0')}</span><b>{s.type}</b></div><div className="assigned-name">{s.internId === user.id ? <><b>{s.internName}</b><span className="you-tag">YOU</span></> : user.role === 'ADMIN' || user.role === 'ADVISOR' ? s.internName || <span className="muted">Unassigned</span> : s.internId ? 'Assigned' : <span className="muted">—</span>}</div><div className="advisor-tag">{s.advisorName || '—'}</div><Pill tone={s.status === 'Assigned' ? 'green' : s.status === 'Unassigned' ? 'gray' : 'blue'}>{s.status}</Pill></div>)}</div></Card>)}</div></> }

function Picker({ user, days, showToast }) { const [spinning, setSpinning] = useState(false), [chosen, setChosen] = useState([]), [present, setPresent] = useState(8), [reelIndex, setReelIndex] = useState(1); const choices = ['Ananya Nair', 'Ishaan Patel', 'Diya Thomas', 'Kabir Shah', 'Meera Krishnan', 'Arjun Rao', 'Sana Ali', 'Dev Menon']; const slots = ['Host', 'Quote 1', 'Quote 2', 'Quote 3', 'Quote 4', 'Quote 5']; const activeIndex = spinning ? reelIndex : chosen.length ? choices.indexOf(chosen[chosen.length - 1]) : reelIndex; const prevName = choices[(activeIndex - 1 + choices.length) % choices.length]; const centerName = choices[activeIndex]; const nextName = choices[(activeIndex + 1) % choices.length]; const run = () => { if (spinning || chosen.length >= 6) return; setSpinning(true); const timer = setInterval(() => setReelIndex(i => (i + 1) % choices.length), 90); setTimeout(() => { clearInterval(timer); const pool = choices.filter(n => !chosen.includes(n)); const winner = pool[Math.floor(Math.random() * pool.length)]; setReelIndex(choices.indexOf(winner)); setChosen(v => [...v, winner]); setSpinning(false); showToast(`${winner} picked for ${slots[chosen.length]}`); }, 1600); }; return <><PageHeading eyebrow="LIVE RANDOM PICKER" title="Let’s see who’s up next." subtitle="Every intern gets a fair chance. The picker is live for everyone." action={<div className="live-pill"><i /> LIVE</div>} /><div className="picker-grid"><Card className="picker-machine-card"><div className="picker-head"><div><span className="eyebrow">TODAY’S RANDOM PICK DAY</span><h3>Picking: {slots[chosen.length] || 'All picks complete'}</h3><p>{chosen.length} of 6 picked · {present} present in the box</p></div><Pill tone="violet">{days[2]?.date ? formatDate(days[2].date) : 'Today'}</Pill></div><div className={`reel ${spinning ? 'spin' : ''}`}><div className="reel-fade top" /><div className="reel-track"><div className="reel-item">{prevName}</div><div className="reel-center"><span>{centerName}</span></div><div className="reel-item">{nextName}</div></div><div className="reel-fade bottom" /></div>{user.role !== ROLES.INTERN ? <div className="picker-controls"><button className="primary spin-button" onClick={run} disabled={spinning || chosen.length === 6}><Shuffle size={17} />{spinning ? 'Picking...' : chosen.length === 6 ? 'Today’s picks complete' : 'Spin for ' + (slots[chosen.length] || 'next pick')}</button><p>Run by Aarav Menon <span>·</span> Server synced <span>·</span> Undo available</p></div> : <div className="readonly-note"><Activity size={16} /> Live view · {spinning ? 'Picking in progress' : 'Watching the live picker'}</div>}<div className="picker-options"><label><input type="checkbox" /> Only interns yet to present this cycle</label><div>{present} present <span>·</span> {present - chosen.length} still in the box</div></div></Card><Card className="today-picks"><SectionTitle icon={ClipboardList} title="Today’s picks" subtitle="The live results for today" count="6" />{slots.map((slot, i) => <div className={`pick-row ${chosen[i] ? 'picked' : ''}`} key={slot}><div className="pick-order">{String(i + 1).padStart(2, '0')}</div><div><small>{slot}</small><b>{chosen[i] || 'Waiting for a pick'}</b></div>{chosen[i] ? <Pill tone="green">Picked</Pill> : <Pill tone="gray">Waiting</Pill>}</div>)}</Card></div><Card className="attendance-card"><SectionTitle icon={Users} title="Today’s attendance" subtitle="Only present interns can be picked" action={user.role !== ROLES.INTERN && <button className="secondary small-btn" onClick={() => showToast('Attendance updated')}>Edit attendance</button>} /><div className="attendance-people">{choices.map((name, i) => <div key={name} className={`person-chip ${i < present ? 'present' : ''}`}><span className="avatar small-avatar">{name.split(' ').map(v => v[0]).join('')}</span><span>{user.role === ROLES.INTERN && i !== 0 ? 'Intern' : name}</span>{i < present ? <Check size={14} /> : <span className="muted">—</span>}</div>)}</div></Card></> }

function Requests({ user, requests, showToast }) { const [reason, setReason] = useState(''); const isIntern = user.role === ROLES.INTERN; return <><PageHeading eyebrow="EXTENSION CENTER" title={isIntern ? 'My extension requests' : 'Request center'} subtitle={isIntern ? 'Ask for more time when you need it. Your advisor will review your request.' : 'Review extension requests from your intern group.'} />{isIntern && <div className="request-layout"><Card className="request-form-card"><SectionTitle icon={Clock3} title="Request an extension" subtitle="Approved requests move you to the end of this cycle." /><label className="field-label">Session date<select><option>{formatDate(requests[0]?.date)}</option><option>{formatDate(requests[1]?.date)}</option></select></label><label className="field-label">Reason for your request <span className="required">*</span><select value={reason} onChange={e => setReason(e.target.value)}><option value="">Choose a reason</option><option>University examination</option><option>Illness or medical appointment</option><option>Family commitment</option><option>Other</option></select></label><label className="field-label">Add a note <span className="optional">OPTIONAL</span><textarea rows="3" placeholder="Add a little more context for your advisor…" /></label><div className="form-note"><CircleHelp size={17} /><span>If approved, you'll move to the end of this cycle's rotation. Your slot will be reassigned.</span></div><div className="extension-counter"><span>Extensions used this cycle</span><b>1 of 2</b></div><button className="primary" disabled={!reason} onClick={() => { showToast('Extension request sent to your advisor'); setReason(''); }}>Send request <span>→</span></button></Card><Card><SectionTitle icon={ClipboardList} title="Request history" subtitle="Updates on your past requests" />{requests.map(r => <div className="history-item" key={r.id}><div className="history-top"><b>{r.reason}</b><Pill tone={r.status === 'Pending' ? 'amber' : 'green'}>{r.status}</Pill></div><span>{formatDate(r.date)} · submitted Dec 12</span><p>{r.note || 'Your advisor has been notified.'}</p></div>)}</Card></div>} {!isIntern && <Card><SectionTitle icon={Clock3} title="Pending requests" subtitle="Review and respond to extension requests" count={requests.filter(r => r.status === 'Pending').length} /><div className="table-head"><span>INTERN</span><span>SESSION DATE</span><span>REASON</span><span>USED</span><span>ACTION</span></div>{requests.map(r => <div className="admin-table-row" key={r.id}><b>{r.internName}</b><span>{formatDate(r.date)}</span><span>{r.reason}</span><Pill tone="amber">{r.extensionsUsed} of 2</Pill><div className="inline-actions"><button className="approve-btn" onClick={() => showToast('Request approved and audit entry recorded')}>Approve</button><button className="decline-btn" onClick={() => showToast('Request declined')}>Decline</button></div></div>)}</Card>}</> }

function Schedule({ user, days, showToast }) { return <><PageHeading eyebrow="SCHEDULE MANAGEMENT" title="Keep the rotation moving." subtitle="Review assignments, fill open slots and keep things fair." action={<button className="primary" onClick={() => showToast('Queue auto-filled for the next three days')}>Auto-fill from queue <Sparkles size={16} /></button>} /><div className="schedule-stats"><Stat icon={CalendarDays} label="UPCOMING DAYS" value="3" /><Stat icon={Users} label="INTERNS IN CYCLE" value="24" tone="green" /><Stat icon={Clock3} label="OPEN SLOTS" value="4" tone="pink" /></div><Sessions user={user} days={days} showToast={showToast} /></> }

function Admin({ advisors, interns, showToast }) { const [tab, setTab] = useState('Advisors'); return <><PageHeading eyebrow="ADMINISTRATION" title="People & settings" subtitle="Manage your team, advisor queue and session rules." action={<button className="primary" onClick={() => showToast(`Add ${tab.slice(0, -1).toLowerCase()} form opened`)}>+ Add {tab === 'Advisors' ? 'advisor' : 'intern'}</button>} /><div className="tabs">{['Advisors', 'Interns', 'Holidays', 'Settings', 'Audit log'].map(x => <button onClick={() => setTab(x)} className={tab === x ? 'selected' : ''} key={x}>{x}</button>)}</div><Card><SectionTitle icon={tab === 'Advisors' ? Users : tab === 'Holidays' ? CalendarDays : Settings} title={tab} subtitle={tab === 'Advisors' ? 'Advisor queue order and group overview' : `Manage ${tab.toLowerCase()} for Bridgeon`} />{tab === 'Advisors' ? advisors.map((a, i) => <div className="people-row" key={a.id}><div className="drag-handle">⠿</div><div className="avatar">{a.name.split(' ').map(x => x[0]).join('')}</div><div className="people-name"><b>{a.name}</b><small>{a.email}</small></div><Pill tone={i === 0 ? 'green' : 'blue'}>{i === 0 ? 'Active group' : 'Queued'}</Pill><div className="people-count"><b>{a.internCount}</b><small>interns</small></div><button className="icon-button" onClick={() => showToast(`Edit ${a.name}`)}><MoreHorizontal size={18} /></button></div>) : tab === 'Interns' ? interns.map(i => <div className="people-row" key={i.id}><div className="avatar">{i.name.split(' ').map(x => x[0]).join('')}</div><div className="people-name"><b>{i.name}</b><small>{i.email}</small></div><span className="advisor-tag">{advisors.find(a => a.id === i.advisorId)?.name}</span><Pill tone="green">Active</Pill><button className="secondary small-btn" onClick={() => showToast(`Edit ${i.name}`)}>Edit</button></div>) : tab === 'Holidays' ? <div className="holiday-list">{['Republic Day', 'Onam', 'Vishu', 'Independence Day', 'Gandhi Jayanti', 'Christmas'].map((x, i) => <div key={x}><div className="holiday-icon"><CalendarDays size={17} /></div><b>{x}</b><span>{['Jan 26', 'Aug 27', 'Apr 14', 'Aug 15', 'Oct 2', 'Dec 25'][i]}</span><Pill tone="violet">{i % 2 ? 'Festival' : 'National'}</Pill></div>)}</div> : tab === 'Settings' ? <div className="settings-list">{[['Extension limit', '2 requests per cycle'], ['Notice period', '24 hours'], ['Normal day template', '9 slots'], ['Random pick day', '6 slots'], ['Working days', 'Monday – Friday']].map(x => <div key={x[0]}><b>{x[0]}</b><span>{x[1]}</span><button className="text-button" onClick={() => showToast(`${x[0]} settings opened`)}>Edit</button></div>)}</div> : <div className="audit-list">{['Aarav Menon approved an extension request', 'Priya Sharma updated advisor queue order', 'Neha Varma assigned Quote 2 to an intern'].map((x, i) => <div key={x}><div className="audit-icon"><Activity size={16} /></div><span><b>{x}</b><small>{i + 1} hour{i ? 's' : ''} ago · Logged with actor and reason</small></span></div>)}</div>}</Card></> }

function Analytics() { return <><PageHeading eyebrow="FAIRNESS & PARTICIPATION" title="A fairer rotation, at a glance." subtitle="See participation across teams and spot patterns early." /><div className="stats-grid"><Stat icon={Users} label="INTERNS IN ROTATION" value="24" detail="Across 3 groups" /><Stat icon={Check} label="PRESENTED THIS CYCLE" value="42" detail="52% complete" tone="green" /><Stat icon={Clock3} label="MISSED SESSIONS" value="3" detail="This month" tone="pink" /></div><div className="analytics-grid"><Card><SectionTitle icon={ChartNoAxesCombined} title="Participation by advisor group" subtitle="Progress in the current rotation cycle" /><div className="chart-list">{[['Aarav Menon', 8, 12], ['Neha Varma', 6, 8], ['Rohan Das', 7, 10]].map(([name, done, total]) => <div key={name}><div><b>{name}</b><span>{done} of {total} presented</span></div><div className="progress-track"><i style={{ width: `${Math.round(done / total * 100)}%` }} /></div></div>)}</div></Card><Card><SectionTitle icon={Shield} title="Rotation fairness" subtitle="Presentation balance across interns" /><div className="fairness-score"><b>92<span>/100</span></b><Pill tone="green">Healthy balance</Pill></div><p className="muted">Intern participation is balanced across groups this cycle.</p><div className="fairness-bars">{Array.from({ length: 12 }, (_, i) => <i key={i} style={{ height: `${25 + (i * 31 % 60)}%` }} />)}</div></Card></div></> }

function NotificationsPage({ notifications, user }) { const visible = notifications.filter(n => user.role !== 'INTERN' || n.recipientId === user.id); return <><PageHeading eyebrow="YOUR UPDATES" title="Notifications" subtitle="Private updates about your sessions and requests." /><Card><SectionTitle icon={Bell} title="Recent notifications" subtitle="Only you can see these updates" count={visible.filter(n => !n.read).length} />{visible.length ? visible.map(n => <div className="full-notice" key={n.id}><div className="notice-icon"><Bell size={17} /></div><div><b>{n.title}</b><p>{n.body}</p><small>Today · 8:45 AM</small></div><i className={n.read ? '' : 'unread-dot'} /></div>) : <Empty icon={Bell} title="No notifications yet" body="Updates about your sessions will show up here." />}</Card></> }

function MorningScrum({ user, interns, showToast }) {
    const queryClient = useQueryClient();
    const [weekOffset, setWeekOffset] = useState(0);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [generating, setGenerating] = useState(false);
    const weekMeta = getWeekMeta(weekOffset);
    const canManage = hasRole(user, [ROLES.ADMIN, ROLES.ADVISOR]);
    const activeStudents = interns.filter((s) => s.active !== false);
    const { data: allocation = null, isLoading } = useQuery({ queryKey: ['scrum', weekMeta.weekKey], queryFn: () => getScrumAllocation(weekMeta.weekKey) });
    const myTeam = allocation?.teams.find((t) => t.members.some((m) => m.id === user.id)) || null;

    const handleGenerate = async () => {
        if (generating || allocation) return;
        setGenerating(true);
        try {
            const next = await generateScrumAllocation({ weekKey: weekMeta.weekKey, weekNumber: weekMeta.weekNumber, dateRange: weekMeta.dateRange, user });
            queryClient.setQueryData(['scrum', weekMeta.weekKey], next);
            setConfirmOpen(false);
            showToast(`Generated ${next.teams.length} weekly scrum teams for Week ${weekMeta.weekNumber}`);
        } catch (err) {
            showToast(err?.message || 'Could not generate teams');
        } finally {
            setGenerating(false);
        }
    };

    return <div className="scrum-page">
        <PageHeading
            eyebrow="WEEKLY RANDOM TEAMS"
            title="Morning Scrum"
            subtitle="Your weekly team allocation for this week."
            action={<div className="scrum-toolbar">
                <div className="segmented">
                    <button className={weekOffset === 0 ? 'on' : ''} onClick={() => setWeekOffset(0)}>This week</button>
                    <button className={weekOffset === 1 ? 'on' : ''} onClick={() => setWeekOffset(1)}>Next week</button>
                </div>
                {canManage && <button className="primary" disabled={Boolean(allocation) || generating} onClick={() => setConfirmOpen(true)}>
                    <Shuffle size={16} />{allocation ? `Generated (Week ${weekMeta.weekNumber})` : 'Generate Weekly Teams'}
                </button>}
            </div>}
        />

        {user.role === ROLES.INTERN && myTeam && <Card className="scrum-highlight">
            <div className="scrum-highlight-copy">
                <span className="eyebrow">YOUR TEAM THIS WEEK</span>
                <h3>{myTeam.name} · Led by {myTeam.leaderName}</h3>
                <p>You are grouped with {myTeam.members.length - 1} teammates for {weekMeta.dateRange}.</p>
            </div>
            <div className="scrum-leader-pill"><Crown size={15} /> Scrum Leader: <b>{myTeam.leaderName}</b></div>
        </Card>}

        {isLoading ? <Card><Empty icon={UsersRound} title="Loading teams" body="Fetching this week's Morning Scrum allocation..." /></Card> :
            allocation ? <div className="scrum-grid">
                {allocation.teams.map((team) => {
                    const isMine = team.members.some((m) => m.id === user.id);
                    return <Card key={team.id} className={`scrum-team-card ${isMine ? 'mine' : ''}`}>
                        <div className="scrum-team-head">
                            <div className="scrum-team-title">
                                <h3>{team.name}</h3>
                                {isMine && <span className="you-tag">YOUR TEAM</span>}
                            </div>
                            <Pill tone="blue">{team.members.length} {team.members.length === 1 ? 'member' : 'members'}</Pill>
                        </div>
                        <div className="scrum-leader-banner">
                            <span className="scrum-crown"><Crown size={15} /></span>
                            <div>
                                <small>SCRUM LEADER</small>
                                <b>{team.leaderName}</b>
                            </div>
                        </div>
                        <div className="scrum-members">
                            {team.members.map((member) => {
                                const isLeader = member.id === team.leaderId;
                                const isCurrent = member.id === user.id;
                                return <div key={member.id} className={`scrum-member-row ${isLeader ? 'leader' : ''}`}>
                                    <span className="avatar small-avatar">{member.name.split(' ').map((v) => v[0]).join('')}</span>
                                    <span className="scrum-member-name">
                                        {member.name}
                                        {isCurrent && <span className="you-tag">YOU</span>}
                                    </span>
                                    {isLeader && <span className="leader-badge"><Crown size={13} /> Leader</span>}
                                </div>;
                            })}
                        </div>
                    </Card>;
                })}
            </div> : <Card><Empty icon={UsersRound} title={`No teams generated for Week ${weekMeta.weekNumber}`} body={canManage ? 'Click "Generate Weekly Teams" to randomly divide all active students into weekly teams.' : 'Your advisor or administrator has not generated teams for this week yet.'} /></Card>}

        {confirmOpen && <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
            <Card className="scrum-modal">
                <SectionTitle icon={Shuffle} title="Generate Weekly Teams?" subtitle={`Week ${weekMeta.weekNumber} · ${weekMeta.dateRange}`} />
                <p className="scrum-modal-copy">This will randomly divide all <b>{activeStudents.length} active students</b> into balanced weekly teams and automatically assign one Scrum Leader per team. Once generated, teams remain locked for Week {weekMeta.weekNumber}.</p>
                <div className="scrum-modal-actions">
                    <button className="secondary" onClick={() => setConfirmOpen(false)} disabled={generating}>Cancel</button>
                    <button className="primary" onClick={handleGenerate} disabled={generating}><Check size={16} />{generating ? 'Generating...' : 'Confirm & Generate'}</button>
                </div>
            </Card>
        </div>}
    </div>;
}

function PresentationPage({ user, interns, showToast }) {
    const queryClient = useQueryClient();
    const canManage = hasRole(user, [ROLES.ADMIN, ROLES.ADVISOR]);
    const { data: presentations = [], isLoading } = useQuery({ queryKey: ['presentations'], queryFn: getPresentations });
    const wednesdays = upcomingWednesdays(6);

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [addOpen, setAddOpen] = useState(false);
    const [selectedInternId, setSelectedInternId] = useState('');
    const [addDate, setAddDate] = useState('');
    const [addTopic, setAddTopic] = useState('');
    const [activeStage, setActiveStage] = useState(PRESENTATION_STAGES.INTERNAL);
    const [weekFilter, setWeekFilter] = useState('ALL');
    const [viewTarget, setViewTarget] = useState(null);
    const [scheduleTarget, setScheduleTarget] = useState(null);
    const [scheduleDate, setScheduleDate] = useState('');
    const [evalTarget, setEvalTarget] = useState(null);
    const [evalResult, setEvalResult] = useState('');
    const [evalFeedback, setEvalFeedback] = useState('');
    const [evalNextDate, setEvalNextDate] = useState('');
    const [confirmAction, setConfirmAction] = useState(null);
    const [busy, setBusy] = useState(false);

    const syncList = (next) => queryClient.setQueryData(['presentations'], next);

    if (!canManage) {
        const myRecord = presentations.find((p) => p.internId === user.id);
        const stages = [PRESENTATION_STAGES.INTERNAL, PRESENTATION_STAGES.MOCK, PRESENTATION_STAGES.TECHSPARK];
        const currentIdx = myRecord ? stages.indexOf(myRecord.stage) : -1;
        return <div className="pres-page">
            <PageHeading eyebrow="TECHSPARK SELECTION PIPELINE" title="Presentation" subtitle="Track your presentation stage, schedule, and advisor feedback." />
            {isLoading ? <Card><Empty icon={Presentation} title="Loading presentation status" body="Fetching your presentation details..." /></Card> :
                !myRecord ? <Card><Empty icon={Presentation} title="Not in presentation pipeline yet" body="You have not been added to the presentation list. Your advisor will add you when your turn is scheduled." /></Card> :
                    <>
                        <Card className="pres-stepper-card">
                            <div className="pres-stepper">
                                {stages.map((stage, idx) => {
                                    const done = myRecord.status === PRESENTATION_STATUSES.COMPLETED || idx < currentIdx;
                                    const active = myRecord.status !== PRESENTATION_STATUSES.COMPLETED && idx === currentIdx;
                                    return <div key={stage} className={`pres-step ${done ? 'done' : ''} ${active ? 'active' : ''}`}>
                                        <div className="pres-step-dot">{done ? <Check size={14} /> : idx + 1}</div>
                                        <div>
                                            <small>STAGE {idx + 1}</small>
                                            <b>{stage}</b>
                                        </div>
                                    </div>;
                                })}
                            </div>
                        </Card>
                        <div className="pres-intern-grid">
                            <Card className="pres-intern-card">
                                <div className="pres-intern-top">
                                    <div>
                                        <span className="eyebrow">CURRENT STAGE</span>
                                        <h3>{myRecord.stage}</h3>
                                    </div>
                                    <Pill tone={statusTone(myRecord.status)}>{myRecord.status}</Pill>
                                </div>
                                <div className="pres-meta-grid">
                                    <div><span>UPCOMING DATE</span><b>{myRecord.scheduledDate ? formatDate(myRecord.scheduledDate) : 'To be scheduled'}</b></div>
                                    <div><span>RETAKE DATE</span><b>{myRecord.retakeDate ? formatDate(myRecord.retakeDate) : '—'}</b></div>
                                    <div><span>ADVISOR</span><b>{myRecord.advisorName || 'Bridgeon Advisor'}</b></div>
                                    <div><span>NEXT STEP</span><b>{myRecord.status === PRESENTATION_STATUSES.COMPLETED ? 'All stages completed' : myRecord.stage === PRESENTATION_STAGES.INTERNAL ? 'Mock Presentation' : myRecord.stage === PRESENTATION_STAGES.MOCK ? 'Wednesday TechSpark' : 'Final TechSpark Session'}</b></div>
                                </div>
                                {myRecord.feedback && <div className="pres-feedback-box">
                                    <small>ADVISOR FEEDBACK</small>
                                    <p>{myRecord.feedback}</p>
                                </div>}
                            </Card>
                            <Card>
                                <SectionTitle icon={ClipboardList} title="Evaluation history" subtitle="Previous reviews and feedback" count={myRecord.history.length} />
                                {myRecord.history.length ? <div className="pres-history-list">
                                    {myRecord.history.map((h) => <div key={h.id} className="pres-history-item">
                                        <div className="pres-history-head">
                                            <b>{h.stage}</b>
                                            <Pill tone={statusTone(h.result)}>{h.result}</Pill>
                                        </div>
                                        <p>{h.feedback || 'No additional feedback.'}</p>
                                        <small>Evaluated by {h.evaluatedBy}{h.scheduledDate ? ` · ${formatDate(h.scheduledDate)}` : ''}</small>
                                    </div>)}
                                </div> : <Empty icon={ClipboardList} title="No evaluations yet" body="Your evaluation results and advisor notes will appear here." />}
                            </Card>
                        </div>
                    </>}
        </div>;
    }

    const availableInterns = interns.filter((i) => i.active !== false && !presentations.some((p) => p.internId === i.id));
    const thisWeek = getWeekMeta(0);
    const nextWeek = getWeekMeta(1);

    const stageTheme = activeStage === PRESENTATION_STAGES.MOCK ? 'purple' : activeStage === PRESENTATION_STAGES.TECHSPARK ? 'teal' : 'blue';
    const stageRecords = presentations.filter((p) => p.stage === activeStage);
    const filtered = stageRecords.filter((p) => {
        const q = search.trim().toLowerCase();
        const matchesSearch = !q || p.internName.toLowerCase().includes(q) || p.internEmail.toLowerCase().includes(q) || (p.topic || '').toLowerCase().includes(q);
        const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
        return matchesSearch && matchesStatus;
    });

    const stageCounts = {
        [PRESENTATION_STAGES.INTERNAL]: presentations.filter((p) => p.stage === PRESENTATION_STAGES.INTERNAL).length,
        [PRESENTATION_STAGES.MOCK]: presentations.filter((p) => p.stage === PRESENTATION_STAGES.MOCK).length,
        [PRESENTATION_STAGES.TECHSPARK]: presentations.filter((p) => p.stage === PRESENTATION_STAGES.TECHSPARK).length,
    };

    const totalStage = stageRecords.length;
    const scheduledStage = stageRecords.filter((p) => p.status === PRESENTATION_STATUSES.SCHEDULED || p.status === PRESENTATION_STATUSES.RETAKE_SCHEDULED).length;
    const pendingEvalStage = stageRecords.filter((p) => p.status === PRESENTATION_STATUSES.NOT_STARTED || p.status === PRESENTATION_STATUSES.SCHEDULED).length;
    const needsImprovementStage = stageRecords.filter((p) => p.status === PRESENTATION_STATUSES.NEEDS_IMPROVEMENT || p.status === PRESENTATION_STATUSES.RETAKE_SCHEDULED).length;
    const readyTechSpark = stageRecords.filter((p) => p.status === PRESENTATION_STATUSES.READY_FOR_TECHSPARK).length;
    const scheduledTechSpark = stageRecords.filter((p) => p.status === PRESENTATION_STATUSES.SCHEDULED).length;
    const completedTechSpark = stageRecords.filter((p) => p.status === PRESENTATION_STATUSES.COMPLETED).length;
    const readyToScheduleTechSpark = stageRecords.find((p) => p.status === PRESENTATION_STATUSES.READY_FOR_TECHSPARK);

    const summaryCards = activeStage === PRESENTATION_STAGES.TECHSPARK
        ? [
            { label: 'READY TO SCHEDULE', value: readyTechSpark },
            { label: 'SCHEDULED', value: scheduledTechSpark },
            { label: 'COMPLETED', value: completedTechSpark },
        ]
        : [
            { label: 'TOTAL INTERNS', value: totalStage },
            { label: 'SCHEDULED', value: scheduledStage },
            { label: 'PENDING EVALUATION', value: pendingEvalStage },
            { label: 'NEEDS IMPROVEMENT', value: needsImprovementStage },
        ];

    const stageMeta = activeStage === PRESENTATION_STAGES.INTERNAL
        ? { title: 'Internal Presentation', subtitle: 'Evaluate interns on their first presentation.', dateCol: 'Scheduled Date' }
        : activeStage === PRESENTATION_STAGES.MOCK
            ? { title: 'Mock Presentation', subtitle: 'Evaluate interns who passed Internal Presentation.', dateCol: 'Mock Date' }
            : { title: 'TechSpark', subtitle: `Upcoming Wednesday session: ${wednesdays[0]?.label || 'Every Wednesday'}`, dateCol: 'Session Date' };

    const stageStatusOptions = activeStage === PRESENTATION_STAGES.INTERNAL
        ? [PRESENTATION_STATUSES.NOT_STARTED, PRESENTATION_STATUSES.SCHEDULED, PRESENTATION_STATUSES.NEEDS_IMPROVEMENT, PRESENTATION_STATUSES.RETAKE_SCHEDULED]
        : activeStage === PRESENTATION_STAGES.MOCK
            ? [PRESENTATION_STATUSES.NOT_STARTED, PRESENTATION_STATUSES.SCHEDULED, PRESENTATION_STATUSES.NEEDS_IMPROVEMENT, PRESENTATION_STATUSES.RETAKE_SCHEDULED, PRESENTATION_STATUSES.READY_FOR_TECHSPARK]
            : [PRESENTATION_STATUSES.READY_FOR_TECHSPARK, PRESENTATION_STATUSES.SCHEDULED, PRESENTATION_STATUSES.COMPLETED];

    const openScheduleModal = (record, isRetake = false) => {
        setScheduleTarget({ record, isRetake });
        if (record.stage === PRESENTATION_STAGES.TECHSPARK) {
            setScheduleDate(record.scheduledDate || wednesdays[0]?.key || '');
        } else {
            setScheduleDate((isRetake ? record.retakeDate : record.scheduledDate) || '');
        }
    };

    const openEvalModal = (record) => {
        const options = allowedResultsForStage(record.stage);
        setEvalTarget(record);
        setEvalResult(options[0] || '');
        setEvalFeedback('');
        setEvalNextDate('');
    };

    const handleAddIntern = async (e) => {
        e.preventDefault();
        const intern = interns.find((i) => i.id === selectedInternId);
        if (!intern || busy) return;
        setBusy(true);
        try {
            const next = await addPresentationIntern({ intern, topic: addTopic, scheduledDate: addDate, user });
            syncList(next);
            setAddOpen(false);
            setSelectedInternId('');
            setAddDate('');
            setAddTopic('');
            showToast(`${intern.name} added to Internal Presentation`);
        } catch (err) {
            showToast(err?.message || 'Could not add intern');
        } finally {
            setBusy(false);
        }
    };

    const handleSchedule = async (e) => {
        e.preventDefault();
        if (!scheduleTarget || busy) return;
        setBusy(true);
        try {
            const next = await schedulePresentation({ id: scheduleTarget.record.id, date: scheduleDate, isRetake: scheduleTarget.isRetake, user });
            syncList(next);
            setScheduleTarget(null);
            showToast(scheduleTarget.isRetake ? 'Retake scheduled' : 'Presentation scheduled');
        } catch (err) {
            showToast(err?.message || 'Could not schedule presentation');
        } finally {
            setBusy(false);
        }
    };

    const handleEvaluate = async (e) => {
        e.preventDefault();
        if (!evalTarget || !evalResult || busy) return;
        setBusy(true);
        try {
            const next = await evaluatePresentation({ id: evalTarget.id, result: evalResult, feedback: evalFeedback, nextDate: evalNextDate, user });
            syncList(next);
            setEvalTarget(null);
            showToast(`Saved evaluation: ${evalResult}`);
        } catch (err) {
            showToast(err?.message || 'Could not save evaluation');
        } finally {
            setBusy(false);
        }
    };

    const handleConfirmAction = async () => {
        if (!confirmAction || busy) return;
        setBusy(true);
        try {
            if (confirmAction.type === 'remove') {
                const next = await removePresentationIntern({ id: confirmAction.record.id, user });
                syncList(next);
                if (viewTarget?.id === confirmAction.record.id) setViewTarget(null);
                showToast(`${confirmAction.record.internName} removed from pipeline`);
            } else if (confirmAction.type === 'complete') {
                const next = await evaluatePresentation({ id: confirmAction.record.id, result: PRESENTATION_STATUSES.COMPLETED, feedback: confirmAction.record.feedback || 'Successfully completed TechSpark session.', user });
                syncList(next);
                showToast(`${confirmAction.record.internName} marked as Completed`);
            }
            setConfirmAction(null);
        } catch (err) {
            showToast(err?.message || 'Action failed');
        } finally {
            setBusy(false);
        }
    };

    return <div className={`pres-adv-page theme-${stageTheme}`}>
        <div className="pres-adv-header">
            <div>
                <h1>Presentation</h1>
                <p>Manage the complete presentation journey for Bridgeon interns.</p>
            </div>
            <select className="pres-week-select" value={weekFilter} onChange={(e) => setWeekFilter(e.target.value)} aria-label="Select week">
                <option value="ALL">All weeks</option>
                <option value={thisWeek.weekKey}>Week {thisWeek.weekNumber} · {thisWeek.dateRange}</option>
                <option value={nextWeek.weekKey}>Week {nextWeek.weekNumber} · {nextWeek.dateRange}</option>
            </select>
        </div>

        <div className="pres-stage-tabs" role="tablist">
            {[
                { key: PRESENTATION_STAGES.INTERNAL, label: 'Internal Presentation', tone: 'blue' },
                { key: PRESENTATION_STAGES.MOCK, label: 'Mock Presentation', tone: 'purple' },
                { key: PRESENTATION_STAGES.TECHSPARK, label: 'TechSpark', tone: 'teal' },
            ].map((tab) => <button
                key={tab.key}
                role="tab"
                aria-selected={activeStage === tab.key}
                className={`pres-stage-tab tab-${tab.tone} ${activeStage === tab.key ? 'active' : ''}`}
                onClick={() => { setActiveStage(tab.key); setStatusFilter('ALL'); setSearch(''); }}
            >
                <span>{tab.label}</span>
                <span className="pres-tab-count">{stageCounts[tab.key]}</span>
            </button>)}
        </div>

        <div className="pres-stage-panel">
            <div className="pres-section-head">
                <div>
                    <h2>{stageMeta.title}</h2>
                    <p>{stageMeta.subtitle}</p>
                </div>
                {activeStage === PRESENTATION_STAGES.INTERNAL && <button className="pres-accent-btn" onClick={() => { setSelectedInternId(availableInterns[0]?.id || ''); setAddOpen(true); }} disabled={availableInterns.length === 0}>
                    + Add Intern
                </button>}
                {activeStage === PRESENTATION_STAGES.TECHSPARK && <button className="pres-accent-btn" onClick={() => readyToScheduleTechSpark && openScheduleModal(readyToScheduleTechSpark, false)} disabled={!readyToScheduleTechSpark}>
                    <CalendarDays size={15} /> Schedule Interns
                </button>}
            </div>

            <div className={`pres-kpi-row cols-${summaryCards.length}`}>
                {summaryCards.map((item) => <div key={item.label} className="pres-kpi-card">
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                </div>)}
            </div>

            <div className="pres-toolbar">
                <div className="pres-search">
                    <Search size={15} />
                    <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search interns..." />
                </div>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
                    <option value="ALL">All statuses</option>
                    {stageStatusOptions.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
            </div>

            <div className="pres-table-wrap">
                <table className="pres-table">
                    <thead>
                        <tr>
                            <th>Intern</th>
                            <th>Topic</th>
                            <th>{stageMeta.dateCol}</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.length ? filtered.map((record) => {
                            const isCompleted = record.status === PRESENTATION_STATUSES.COMPLETED;
                            const needsRetake = record.status === PRESENTATION_STATUSES.NEEDS_IMPROVEMENT || record.status === PRESENTATION_STATUSES.RETAKE_SCHEDULED;
                            const displayDate = record.retakeDate ? formatDate(record.retakeDate) : record.scheduledDate ? formatDate(record.scheduledDate) : '—';
                            return <tr key={record.id}>
                                <td>
                                    <div className="pres-intern-cell">
                                        <span className="avatar small-avatar">{record.internName.split(' ').map((v) => v[0]).join('')}</span>
                                        <div>
                                            <b>{record.internName}</b>
                                            <small>{record.internEmail}</small>
                                        </div>
                                    </div>
                                </td>
                                <td className="pres-topic-cell">{record.topic || 'Technical Presentation'}</td>
                                <td>{displayDate}</td>
                                <td><Pill tone={statusTone(record.status)}>{record.status}</Pill></td>
                                <td>
                                    <div className="pres-row-actions">
                                        <button className="pres-link-btn" onClick={() => setViewTarget(record)}>View</button>
                                        {!isCompleted && activeStage !== PRESENTATION_STAGES.TECHSPARK && <>
                                            <button className="pres-link-btn accent" onClick={() => openEvalModal(record)}>Evaluate</button>
                                            {needsRetake ? <button className="pres-link-btn" onClick={() => openScheduleModal(record, true)}>Schedule Retake</button> :
                                                !record.scheduledDate && <button className="pres-link-btn" onClick={() => openScheduleModal(record, false)}>Schedule</button>}
                                        </>}
                                        {!isCompleted && activeStage === PRESENTATION_STAGES.TECHSPARK && <>
                                            <button className="pres-link-btn" onClick={() => openScheduleModal(record, false)}>{record.scheduledDate ? 'Reschedule' : 'Schedule'}</button>
                                            <button className="pres-link-btn accent" onClick={() => setConfirmAction({ type: 'complete', record })}>Mark Completed</button>
                                        </>}
                                    </div>
                                </td>
                            </tr>;
                        }) : <tr>
                            <td colSpan="5" className="pres-table-empty">No interns in {stageMeta.title} match the current filter.</td>
                        </tr>}
                    </tbody>
                </table>
            </div>
        </div>

        {viewTarget && <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
            <Card className="scrum-modal">
                <SectionTitle icon={Presentation} title={viewTarget.internName} subtitle={`${viewTarget.stage} · ${viewTarget.status}`} />
                <div className="pres-view-details">
                    <div><span>Topic</span><b>{viewTarget.topic || 'Technical Presentation'}</b></div>
                    <div><span>Scheduled Date</span><b>{viewTarget.scheduledDate ? formatDate(viewTarget.scheduledDate) : 'Not scheduled'}</b></div>
                    {viewTarget.retakeDate && <div><span>Retake Date</span><b>{formatDate(viewTarget.retakeDate)}</b></div>}
                    <div><span>Advisor</span><b>{viewTarget.advisorName || 'Advisor'}</b></div>
                </div>
                {viewTarget.feedback && <div className="pres-feedback-box"><small>LATEST FEEDBACK</small><p>{viewTarget.feedback}</p></div>}
                {viewTarget.history.length > 0 && <div className="pres-view-history">
                    <small>EVALUATION HISTORY</small>
                    {viewTarget.history.map((h) => <div key={h.id} className="pres-history-item">
                        <div className="pres-history-head"><b>{h.stage}</b><Pill tone={statusTone(h.result)}>{h.result}</Pill></div>
                        <p>{h.feedback || 'No feedback recorded.'}</p>
                    </div>)}
                </div>}
                <div className="scrum-modal-actions">
                    <button className="decline-btn" onClick={() => setConfirmAction({ type: 'remove', record: viewTarget })}>Remove</button>
                    <button className="secondary" onClick={() => setViewTarget(null)}>Close</button>
                </div>
            </Card>
        </div>}

        {addOpen && <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
            <Card className="scrum-modal">
                <SectionTitle icon={Users} title="Add intern to pipeline" subtitle="Starts in Stage 1: Internal Presentation" />
                <form className="pres-form" onSubmit={handleAddIntern}>
                    <label className="field-label">Select intern
                        <select value={selectedInternId} onChange={(e) => setSelectedInternId(e.target.value)} required>
                            {availableInterns.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.email})</option>)}
                        </select>
                    </label>
                    <label className="field-label">Presentation topic <span className="optional">OPTIONAL</span>
                        <input type="text" value={addTopic} onChange={(e) => setAddTopic(e.target.value)} placeholder="e.g. REST API Architecture" />
                    </label>
                    <label className="field-label">Internal presentation date <span className="optional">OPTIONAL</span>
                        <input type="date" value={addDate} onChange={(e) => setAddDate(e.target.value)} />
                    </label>
                    <div className="scrum-modal-actions">
                        <button type="button" className="secondary" onClick={() => setAddOpen(false)}>Cancel</button>
                        <button type="submit" className="primary" disabled={!selectedInternId || busy}>Add to Pipeline</button>
                    </div>
                </form>
            </Card>
        </div>}

        {scheduleTarget && <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
            <Card className="scrum-modal">
                <SectionTitle icon={CalendarDays} title={scheduleTarget.isRetake ? 'Schedule retake' : 'Schedule presentation'} subtitle={`${scheduleTarget.record.internName} · ${scheduleTarget.record.stage}`} />
                <form className="pres-form" onSubmit={handleSchedule}>
                    {scheduleTarget.record.stage === PRESENTATION_STAGES.TECHSPARK ?
                        <label className="field-label">Select Wednesday TechSpark date
                            <select value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} required>
                                {wednesdays.map((w) => <option key={w.key} value={w.key}>{w.label}</option>)}
                            </select>
                        </label> :
                        <label className="field-label">{scheduleTarget.isRetake ? 'Retake date' : 'Presentation date'}
                            <input type="date" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} required />
                        </label>}
                    <div className="scrum-modal-actions">
                        <button type="button" className="secondary" onClick={() => setScheduleTarget(null)}>Cancel</button>
                        <button type="submit" className="primary" disabled={!scheduleDate || busy}>Save Schedule</button>
                    </div>
                </form>
            </Card>
        </div>}

        {evalTarget && <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
            <Card className="scrum-modal">
                <SectionTitle icon={ClipboardList} title={`Evaluate ${evalTarget.internName}`} subtitle={`Current stage: ${evalTarget.stage}`} />
                <form className="pres-form" onSubmit={handleEvaluate}>
                    <label className="field-label">Evaluation result
                        <select value={evalResult} onChange={(e) => { setEvalResult(e.target.value); setEvalNextDate(''); }} required>
                            {allowedResultsForStage(evalTarget.stage).map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                        </select>
                    </label>
                    <label className="field-label">Advisor feedback
                        <textarea rows="3" value={evalFeedback} onChange={(e) => setEvalFeedback(e.target.value)} placeholder="Share strengths, areas to improve, and next steps..." />
                    </label>
                    {evalResult === PRESENTATION_STATUSES.READY_FOR_TECHSPARK ?
                        <label className="field-label">Schedule Wednesday TechSpark <span className="optional">OPTIONAL</span>
                            <select value={evalNextDate} onChange={(e) => setEvalNextDate(e.target.value)}>
                                <option value="">Leave unscheduled (Ready for TechSpark)</option>
                                {wednesdays.map((w) => <option key={w.key} value={w.key}>{w.label}</option>)}
                            </select>
                        </label> :
                        <label className="field-label">{evalResult === PRESENTATION_STATUSES.NEEDS_IMPROVEMENT ? 'Schedule retake date' : 'Schedule next stage date'} <span className="optional">OPTIONAL</span>
                            <input type="date" value={evalNextDate} onChange={(e) => setEvalNextDate(e.target.value)} />
                        </label>}
                    <div className="scrum-modal-actions">
                        <button type="button" className="secondary" onClick={() => setEvalTarget(null)}>Cancel</button>
                        <button type="submit" className="primary" disabled={!evalResult || busy}>Save Evaluation</button>
                    </div>
                </form>
            </Card>
        </div>}

        {confirmAction && <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
            <Card className="scrum-modal">
                <SectionTitle
                    icon={confirmAction.type === 'complete' ? Check : Trash2}
                    title={confirmAction.type === 'complete' ? 'Mark TechSpark Completed?' : 'Remove Intern from Pipeline?'}
                    subtitle={confirmAction.record.internName}
                />
                <p className="scrum-modal-copy">
                    {confirmAction.type === 'complete'
                        ? `Confirm that ${confirmAction.record.internName} has successfully conducted their Wednesday TechSpark session and completed the presentation pipeline.`
                        : `Remove ${confirmAction.record.internName} from the presentation pipeline? Their current stage record will be deleted.`}
                </p>
                <div className="scrum-modal-actions">
                    <button className="secondary" onClick={() => setConfirmAction(null)} disabled={busy}>Cancel</button>
                    <button className="primary" onClick={handleConfirmAction} disabled={busy}>{busy ? 'Saving...' : 'Confirm'}</button>
                </div>
            </Card>
        </div>}
    </div>;
}

function PageHeading({ eyebrow, title, subtitle, action }) { return <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{subtitle}</p></div>{action}</div> }
function formatDate(key) { if (!key) return 'Date to be confirmed'; return new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' }).format(localDate(key)); }
function monthShort(key) { return key ? new Intl.DateTimeFormat('en', { month: 'short' }).format(localDate(key)).toUpperCase() : 'DEC'; }
