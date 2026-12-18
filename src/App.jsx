import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Bell,
  CalendarDays,
  ChartNoAxesCombined,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  Clock3,
  Crown,
  Eye,
  EyeOff,
  Home,
  LogOut,
  Menu,
  Pencil,
  Presentation,
  Search,
  Settings,
  Shield,
  Shuffle,
  Sparkles,
  Trash2,
  Users,
  UsersRound,
  X,
} from 'lucide-react';
import {
  acknowledgeSlot,
  addPresentationIntern,
  assignNewInternsToScrum,
  assignSlot,
  autoFillNextSession,
  completeSlot,
  confirmPicker,
  createAdvisor,
  createExtension,
  createHoliday,
  createIntern,
  createSession,
  decideExtension,
  deleteAdvisor,
  deleteHoliday,
  deleteIntern,
  evaluatePresentation,
  generateScrumAllocation,
  generateSessions,
  getAdvisors,
  getAnalytics,
  getAuditLogs,
  getCurrentUser,
  getDailyAttendance,
  getDays,
  getHolidays,
  getInterns,
  getInternsPage,
  getNotifications,
  getPickerState,
  getPresentations,
  getRequests,
  getScrumAllocation,
  getSettings,
  loginUser,
  logoutUser,
  markAllNotificationsRead,
  markNotificationRead,
  pickFromRequeue,
  getRequeueList,
  removePresentationIntern,
  rescheduleSession,
  schedulePresentation,
  spinPicker,
  undoPicker,
  updateAdvisor,
  updateDailyAttendance,
  updateIntern,
  updatePickerAttendance,
  updateScrumTeam,
  updateSettings,
} from './api';
import { hasRole } from './auth/roles';
import { PRESENTATION_STAGES, PRESENTATION_STATUSES, ROLES } from './lib/constants';
import { dateKey, localDate } from './lib/dates';
import { allowedResultsForStage, statusTone, upcomingWednesdays } from './lib/presentation';
import { getWeekMeta } from './lib/scrum';
import MyHabits from './pages/MyHabits';
import bridgeonLogo from './assets/bridgeon-logo.png';

const roleMenus = {
  INTERN: [
    ['Dashboard', Home, '/'],
    ['Morning session', CalendarDays, '/sessions'],
    ['Live picker', Shuffle, '/picker'],
    ['Morning Scrum', UsersRound, '/scrum'],
    ['Presentation', Presentation, '/presentation'],
    ['My Habits', CheckSquare, '/habits'],
    ['My requests', ClipboardList, '/requests'],
  ],
  ADVISOR: [
    ['Dashboard', Home, '/'],
    ['Morning session schedule', ClipboardList, '/schedule'],
    ['Live picker', Shuffle, '/picker'],
    ['Morning Scrum', UsersRound, '/scrum'],
    ['Presentation', Presentation, '/presentation'],
    ['Requests', Clock3, '/requests'],
    ['My Interns', Users, '/admin'],
    ['Analytics', ChartNoAxesCombined, '/analytics'],
  ],
  ADMIN: [
    ['Dashboard', Home, '/'],
    ['Morning session schedule', ClipboardList, '/schedule'],
    ['Live picker', Shuffle, '/picker'],
    ['Morning Scrum', UsersRound, '/scrum'],
    ['Presentation', Presentation, '/presentation'],
    ['Requests', Clock3, '/requests'],
    ['People', Users, '/admin'],
    ['Analytics', ChartNoAxesCombined, '/analytics'],
  ],
};
const roleNames = { INTERN: 'Intern', ADVISOR: 'Advisor', ADMIN: 'Administrator' };

export default function App() {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) return null;
    try {
      return JSON.parse(localStorage.getItem('bridgeonUser') || 'null');
    } catch {
      return null;
    }
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [toast, setToast] = useState('');
  const location = useLocation();
  const profileRef = useRef(null);

  const authed = Boolean(user);
  const isManager = Boolean(user && user.role !== ROLES.INTERN);

  const days = useQuery({ queryKey: ['days'], queryFn: () => getDays(), enabled: authed }).data || [];
  const requests = useQuery({ queryKey: ['requests'], queryFn: getRequests, enabled: authed }).data || [];
  const advisors = useQuery({ queryKey: ['advisors'], queryFn: getAdvisors, enabled: isManager }).data || [];
  const interns = useQuery({ queryKey: ['interns'], queryFn: () => getInterns(), enabled: authed }).data || [];
  const holidays = useQuery({ queryKey: ['holidays'], queryFn: getHolidays, enabled: authed }).data || [];
  const notifications = useQuery({ queryKey: ['notifications'], queryFn: getNotifications, enabled: authed }).data || [];
  const presentations = useQuery({ queryKey: ['presentations'], queryFn: getPresentations, enabled: authed }).data || [];

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) return;
    getCurrentUser()
      .then((me) => {
        setUser(me);
        localStorage.setItem('bridgeonUser', JSON.stringify(me));
      })
      .catch(() => {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('bridgeonUser');
        setUser(null);
      });
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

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

  const handleLogin = (loggedInUser) => {
    setUser(loggedInUser);
    queryClient.invalidateQueries();
  };

  const logout = async () => {
    setProfileOpen(false);
    await logoutUser();
    queryClient.clear();
    setUser(null);
  };

  const ctx = { user, days, requests, advisors, interns, holidays, notifications, presentations, showToast };
  if (!user) return <Login onLogin={handleLogin} />;

  const links = roleMenus[user.role] || roleMenus.INTERN;
  const unreadCount = notifications.filter((n) => !n.read && (user.role !== 'INTERN' || n.recipientId === user.id)).length;
  const userInitials = (user.name || user.email || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((v) => v[0].toUpperCase())
    .join('');
  const userEmail = user.email || '';

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <span>›</span>
            <span>›</span>
          </div>
          <span className="brand-name">bridgeon</span>
          <button className="close-menu" onClick={() => setMenuOpen(false)}>
            <X size={19} />
          </button>
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav">
          {links.map(([label, Icon, to]) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              title={label}
            >
              <Icon size={19} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <CircleHelp size={17} />
            <span>Need help?</span>
            <small>Connected to Render API</small>
          </div>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">
              <Menu size={20} />
            </button>
            <div className="topbar-greeting">
              <span className="topbar-hi">Hi {user.name},</span>
              <h2 className="topbar-title">Welcome To Bridgeon!</h2>
            </div>
          </div>
          <div className="top-actions">
            <NavLink to="/notifications" className="icon-button bell-button" aria-label="Notifications">
              <Bell size={20} fill="currentColor" />
              {unreadCount > 0 && <span className="bell-badge">{unreadCount}</span>}
            </NavLink>
            <div className="profile-wrap" ref={profileRef}>
              <button
                type="button"
                className="profile"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-label="Open profile menu"
                title={user.name}
              >
                <div className="avatar">{userInitials}</div>
              </button>
              {profileOpen && (
                <div className="profile-menu" role="menu" aria-label="Account menu">
                  <div className="profile-menu-head">
                    <div className="avatar">{userInitials}</div>
                    <div className="profile-menu-info">
                      <b>{user.name}</b>
                      <span>{userEmail}</span>
                      <small>{roleNames[user.role]}</small>
                    </div>
                  </div>
                  <div className="profile-menu-divider" />
                  <button type="button" className="profile-logout-btn" role="menuitem" onClick={logout}>
                    <LogOut size={16} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main className="content">
          <Routes>
            <Route path="/" element={<Dashboard {...ctx} />} />
            <Route
              path="/sessions"
              element={user.role === ROLES.ADMIN ? <Navigate to="/schedule" replace /> : <Sessions {...ctx} />}
            />
            <Route path="/picker" element={<Picker {...ctx} />} />
            <Route path="/scrum" element={<MorningScrum {...ctx} />} />
            <Route path="/presentation" element={<PresentationPage {...ctx} />} />
            <Route
              path="/habits"
              element={user.role === ROLES.INTERN ? <MyHabits user={user} showToast={showToast} /> : <Navigate to="/" replace />}
            />
            <Route path="/requests" element={<Requests {...ctx} />} />
            <Route
              path="/schedule"
              element={
                user.role === ROLES.ADMIN || user.role === ROLES.ADVISOR ? (
                  <Schedule {...ctx} />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route path="/analytics" element={<Analytics {...ctx} />} />
            <Route
              path="/admin"
              element={
                user.role === ROLES.ADMIN || user.role === ROLES.ADVISOR ? (
                  <Admin {...ctx} />
                ) : (
                  <Navigate to="/" replace />
                )
              }
            />
            <Route path="/notifications" element={<NotificationsPage {...ctx} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <footer>
          © 2026 Bridgeon Solutions <span>•</span> Morning Session Hub
        </footer>
      </div>
      {menuOpen && <button className="overlay" onClick={() => setMenuOpen(false)} />}
      {toast && (
        <div className="toast">
          <Check size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [welcome, setWelcome] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password || busy) return;
    setBusy(true);
    setError('');
    try {
      const me = await loginUser({ email: email.trim(), password });
      setWelcome(true);
      await new Promise((resolve) => setTimeout(resolve, 650));
      setLeaving(true);
      await new Promise((resolve) => setTimeout(resolve, 250));
      onLogin(me);
    } catch (err) {
      setError(err?.message || 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <div className={`login-side ${busy ? 'is-loading' : ''}`}>
        <div className="login-pattern" />
        <img src={bridgeonLogo} alt="Bridgeon logo" className="login-brand-logo" />
        <p className="eyebrow">BUILD BETTER HABITS</p>
        <h2>
          Show up. Share ideas.
          <br />
          Grow together.
        </h2>
        <p>One clear plan for every morning session.</p>
        <div className="login-foot">
          BRIDGEON <span>•</span> LEARN TOGETHER
        </div>
      </div>
      <form className={`login-card ${welcome ? 'is-welcoming' : ''} ${leaving ? 'is-leaving' : ''}`} onSubmit={handleSubmit} aria-busy={busy}>
        {welcome ? (
          <div className="login-welcome" role="status">
            <h1>Welcome back!</h1>
            <p>Taking you to your dashboard...</p>
          </div>
        ) : (
          <>
            <h1>Sign In</h1>
            <p className="muted">Enter your credentials to continue</p>
            <label>
              Email
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@bridgeon.in"
                autoComplete="username"
                required
              />
            </label>
            <label>
              Password
              <div className="password-field">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            {error && (
              <p className="muted" style={{ color: '#c81e1e', marginTop: 4 }} role="alert">
                {error}
              </p>
            )}
            <button className="primary full login-submit" type="submit" disabled={busy}>
              {busy && <span className="login-spinner" aria-hidden="true" />}
              {busy ? 'Signing you in...' : 'Sign In'}
            </button>
          </>
        )}
      </form>
    </div>
  );
}

function SectionTitle({ icon: Icon, title, subtitle, count, action }) {
  return (
    <div className="section-title">
      <div className="title-icon">
        <Icon size={23} />
      </div>
      <div className="title-copy">
        <div className="title-line">
          <h2>{title}</h2>
          {count != null && <span className="count-badge">{count}</span>}
        </div>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
function Card({ children, className = '' }) {
  return <section className={`card ${className}`}>{children}</section>;
}
function Pill({ children, tone = 'blue' }) {
  return <span className={`pill ${tone}`}>{children}</span>;
}
function Stat({ icon: Icon, label, value, detail, tone = 'blue' }) {
  return (
    <div className={`stat-card ${tone}`}>
      <div className="stat-top">
        <div className="stat-icon">
          <Icon size={18} />
        </div>
        {detail && <span className="stat-detail">{detail}</span>}
      </div>
      <span className="stat-label">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
function Empty({ icon: Icon = CalendarDays, title, body }) {
  return (
    <div className="empty-state">
      <div>
        <Icon size={23} />
      </div>
      <b>{title}</b>
      <span>{body}</span>
    </div>
  );
}

function Dashboard(c) {
  const { user, days, requests, advisors, interns, presentations = [], showToast } = c;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const isIntern = user.role === ROLES.INTERN;
  const isManager = !isIntern;
  const analytics = useQuery({ queryKey: ['analytics'], queryFn: () => getAnalytics(), enabled: isManager }).data;

  const mine = days.flatMap((d) =>
    d.slots
      .filter((s) => s.internId === user.id)
      .map((s) => ({ ...s, date: d.date, sessionId: d.id })),
  );
  const next = mine[0] || null;
  const pending = requests.filter((r) => r.status === 'Pending');
  const myInternRecord = isIntern ? interns.find((i) => i.id === user.id) : null;
  const myPresentation = isIntern ? presentations.find((p) => p.internId === user.id) : null;
  const stages = [PRESENTATION_STAGES.INTERNAL, PRESENTATION_STAGES.MOCK, PRESENTATION_STAGES.TECHSPARK];
  const myStageIdx = myPresentation ? stages.indexOf(myPresentation.stage) : -1;
  const presInternal = presentations.filter((p) => p.stage === PRESENTATION_STAGES.INTERNAL).length;
  const presMock = presentations.filter((p) => p.stage === PRESENTATION_STAGES.MOCK).length;
  const presReady = presentations.filter(
    (p) => p.stage === PRESENTATION_STAGES.TECHSPARK && p.status !== PRESENTATION_STATUSES.COMPLETED,
  ).length;
  const presCompleted = presentations.filter((p) => p.status === PRESENTATION_STATUSES.COMPLETED).length;

  const totalSessions = isIntern ? mine.length : days.length;
  const completedCount = isIntern
    ? myInternRecord?.presented ?? mine.filter((m) => m.status === 'Presented').length
    : analytics?.summary?.presented ?? 0;

  const handleAcknowledge = async () => {
    if (!next) return;
    try {
      await acknowledgeSlot({ sessionId: next.sessionId, slotId: next.id });
      await queryClient.invalidateQueries({ queryKey: ['days'] });
      showToast('Assignment acknowledged');
    } catch (err) {
      showToast(err?.message || 'Could not acknowledge slot');
    }
  };

  const handleQuickApprove = async (reqItem) => {
    try {
      await decideExtension({ id: reqItem.id, decision: 'approve' });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['requests'] }),
        queryClient.invalidateQueries({ queryKey: ['days'] }),
      ]);
      showToast('Request approved');
    } catch (err) {
      showToast(err?.message || 'Could not approve request');
    }
  };

  return (
    <div className="dashboard-stack">
      <div className="stats-grid">
        <Stat icon={CalendarDays} label="TOTAL SESSIONS" value={String(totalSessions)} detail="Scheduled" />
        <Stat
          icon={Check}
          label="COMPLETED"
          value={String(completedCount)}
          detail={isIntern ? 'This cycle' : `${analytics?.summary?.fairnessScore ?? 100}% fairness`}
          tone="green"
        />
        <Stat
          icon={Clock3}
          label={isIntern ? 'UP NEXT' : 'NEEDS ATTENTION'}
          value={isIntern ? (next ? formatDate(next.date) : 'None') : String(pending.length)}
          detail={isIntern ? (next ? `${next.type} · 9:30 AM` : 'No upcoming slot') : 'Pending requests'}
          tone="pink"
        />
      </div>
      {isIntern ? (
        <>
          <div className="dashboard-grid">
            <div className="main-stack">
              <Card className="scheduled-card">
                {next ? (
                  <>
                    <div className="scheduled-banner">
                      <div className="scheduled-icon">
                        <Sparkles size={20} />
                      </div>
                      <div>
                        <span className="eyebrow">YOUR NEXT SESSION</span>
                        <h3>
                          You’re on the schedule <span className="you-tag">YOU</span>
                        </h3>
                        <p>Get ready to share during the morning session.</p>
                      </div>
                      <Pill tone="green">{next.status}</Pill>
                    </div>
                    <div className="scheduled-details">
                      <div>
                        <span>DATE</span>
                        <b>{formatDate(next.date)}</b>
                      </div>
                      <div>
                        <span>YOUR SLOT</span>
                        <b>{next.type}</b>
                      </div>
                      <div>
                        <span>TIME</span>
                        <b>9:30 AM IST</b>
                      </div>
                      <div>
                        <span>ADVISOR</span>
                        <b>{next.advisorName || 'Advisor'}</b>
                      </div>
                    </div>
                    <div className="scheduled-actions">
                      {next.status === 'Assigned' && (
                        <button className="secondary" onClick={handleAcknowledge}>
                          <Check size={15} /> Got it
                        </button>
                      )}
                      <button className="text-button" onClick={() => navigate('/requests')}>
                        Request extension
                      </button>
                      <button className="text-button" onClick={() => navigate('/sessions')}>
                        View session plan <span>→</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <Empty icon={CalendarDays} title="No upcoming slots assigned" body="Your assigned morning session turns will appear here." />
                )}
              </Card>
            </div>
            <div className="right-stack">
              <Card className="rotation-card">
                <SectionTitle icon={Activity} title="My rotation status" subtitle="Your place in the current cycle" />
                <div className="rotation-progress">
                  <div className="ring">
                    <b>{myInternRecord?.presented ?? 0}</b>
                  </div>
                  <div>
                    <b>{myInternRecord?.active !== false ? 'In rotation' : 'Inactive'}</b>
                    <p>{myInternRecord?.presented ?? 0} presented this cycle</p>
                    <Pill tone="green">{myInternRecord?.advisorName || 'Group active'}</Pill>
                  </div>
                </div>
                <div className="rotation-line">
                  <span>ROTATION ORDER</span>
                  <b>#{myInternRecord?.rotationOrder ?? '—'}</b>
                </div>
                <small className="muted">Extensions used: {myInternRecord?.extensionsUsed ?? 0}</small>
              </Card>
            </div>
          </div>
          {myPresentation && (
            <Card className="dash-pres-card">
              <SectionTitle
                icon={Presentation}
                title="My presentation"
                subtitle="TechSpark selection pipeline"
                action={<Pill tone={statusTone(myPresentation.status)}>{myPresentation.status}</Pill>}
              />
              <div className="dash-pres-steps">
                {stages.map((st, idx) => {
                  const done = myPresentation.status === PRESENTATION_STATUSES.COMPLETED || idx < myStageIdx;
                  const active = myPresentation.status !== PRESENTATION_STATUSES.COMPLETED && idx === myStageIdx;
                  return (
                    <div key={st} className={`dash-pres-step ${done ? 'done' : ''} ${active ? 'active' : ''}`}>
                      <span className="dash-pres-dot">{done ? <Check size={12} /> : idx + 1}</span>
                      <span>{st}</span>
                    </div>
                  );
                })}
              </div>
              <div className="dash-pres-meta">
                <div>
                  <span>STAGE</span>
                  <b>{myPresentation.stage}</b>
                </div>
                <div>
                  <span>TOPIC</span>
                  <b>{myPresentation.topic || 'Technical Presentation'}</b>
                </div>
                <div>
                  <span>{myPresentation.retakeDate ? 'RETAKE DATE' : 'SCHEDULED DATE'}</span>
                  <b>
                    {myPresentation.retakeDate
                      ? formatDate(myPresentation.retakeDate)
                      : myPresentation.scheduledDate
                        ? formatDate(myPresentation.scheduledDate)
                        : 'To be scheduled'}
                  </b>
                </div>
                <NavLink className="text-button dash-pres-link" to="/presentation">
                  View details <span>→</span>
                </NavLink>
              </div>
            </Card>
          )}
          <CalendarCard {...c} />
          <Card>
            <SectionTitle icon={CalendarDays} title="My upcoming sessions" subtitle="Your next turns in the rotation" count={mine.length} />
            {mine.length ? (
              <div className="session-list">
                {mine.slice(0, 5).map((s, i) => (
                  <div className="session-row" key={s.id || i}>
                    <div className="date-block">
                      <b>{s.date?.slice(-2)}</b>
                      <small>{monthShort(s.date)}</small>
                    </div>
                    <div className="session-desc">
                      <b>{s.type}</b>
                      <small>Bridgeon Morning Session · 9:30 AM</small>
                    </div>
                    <Pill tone={s.status === 'Presented' ? 'green' : 'blue'}>{s.status}</Pill>
                  </div>
                ))}
              </div>
            ) : (
              <Empty icon={CalendarDays} title="No sessions scheduled" body="Once an advisor assigns you to a slot, it will show up here." />
            )}
          </Card>
        </>
      ) : (
        <>
          <div className="dashboard-grid">
            <div className="main-stack">
              <Card className="group-card">
                <div className="group-head">
                  <div>
                    <span className="eyebrow">YOUR ADVISOR GROUP</span>
                    <h3>{user.role === ROLES.ADMIN ? 'All advisor groups' : `${user.name}’s group`}</h3>
                  </div>
                  <Pill tone="green">{analytics?.cycle?.name || 'Active cycle'}</Pill>
                </div>
                <div className="queue-strip">
                  {advisors.map((a, i) => {
                    const stats = analytics?.participationByAdvisor?.find((p) => p.advisorId === a.id);
                    const total = stats?.total || 0;
                    const done = stats?.presented || 0;
                    const pct = total ? Math.round((done / total) * 100) : 0;
                    return (
                      <div className={`queue-group ${i === 0 ? 'selected' : ''}`} key={a.id}>
                        <div className="queue-number">0{a.queueOrder}</div>
                        <div>
                          <b>{a.name}</b>
                          <small>
                            {done}/{total} presented · {a.internCount} interns
                          </small>
                        </div>
                        <div className="mini-progress">
                          <i style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
            <div className="right-stack">
              <Card className="rotation-progress-card">
                <SectionTitle icon={Activity} title="Rotation progress" subtitle={`${analytics?.cycle?.name || 'Current cycle'}`} />
                <div className="big-progress">
                  <b>
                    {analytics?.summary?.presented ?? 0}{' '}
                    <small>/ {analytics?.summary?.totalSlots ?? 0}</small>
                  </b>
                  <span>slots presented</span>
                </div>
                <div className="progress-track">
                  <i
                    style={{
                      width: `${
                        analytics?.summary?.totalSlots
                          ? Math.round((analytics.summary.presented / analytics.summary.totalSlots) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <div className="two-metrics">
                  <div>
                    <b>{analytics?.summary?.internsInRotation ?? interns.length}</b>
                    <small>Active interns</small>
                  </div>
                  <div>
                    <b>{advisors.length}</b>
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
                  <Pill tone="amber">{r.extensionsUsed} used</Pill>
                  <button className="approve-btn" onClick={() => handleQuickApprove(r)}>
                    Approve <span>→</span>
                  </button>
                </div>
              ))
            ) : (
              <Empty icon={Clock3} title="No pending requests" body="All extension requests have been reviewed." />
            )}
          </Card>
          <Card className="dash-pres-card">
            <SectionTitle
              icon={Presentation}
              title="Presentation pipeline"
              subtitle="TechSpark selection overview across all three stages"
              action={
                <NavLink className="text-button" to="/presentation">
                  Manage pipeline <span>→</span>
                </NavLink>
              }
            />
            <div className="dash-pres-stages">
              <div className="dash-pres-stage blue">
                <span>INTERNAL</span>
                <strong>{presInternal}</strong>
                <small>Stage 1</small>
              </div>
              <div className="dash-pres-stage purple">
                <span>MOCK</span>
                <strong>{presMock}</strong>
                <small>Stage 2</small>
              </div>
              <div className="dash-pres-stage teal">
                <span>TECHSPARK READY</span>
                <strong>{presReady}</strong>
                <small>Wednesdays</small>
              </div>
              <div className="dash-pres-stage green">
                <span>COMPLETED</span>
                <strong>{presCompleted}</strong>
                <small>Finished</small>
              </div>
            </div>
          </Card>
          <CalendarCard {...c} />
        </>
      )}
    </div>
  );
}

function CalendarCard({ user, days, holidays, showToast }) {
  const queryClient = useQueryClient();
  const [view, setView] = useState('Month');
  const [monthCursor, setMonthCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(null);
  const [holidayName, setHolidayName] = useState('');
  const [holidayType, setHolidayType] = useState('company');
  const [busy, setBusy] = useState(false);

  const isWeeklyOffKey = (key) => localDate(key).getDay() === 0;

  const isAdmin = user?.role === ROLES.ADMIN;
  const year = monthCursor.getFullYear();
  const month = monthCursor.getMonth();
  const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}`;

  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const totalCells = firstWeekday + daysInMonth > 35 ? 42 : 35;

  const shiftMonth = (delta) => {
    setMonthCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const monthSessions = days.filter((d) => d.date?.startsWith(monthPrefix));
  const monthHolidays = holidays.filter((h) => h.date?.startsWith(monthPrefix));
  const listDates = Array.from(new Set([...monthSessions.map((d) => d.date), ...monthHolidays.map((h) => h.date)])).sort();

  const openDayModal = (key) => {
    const event = days.find((e) => e.date === key) || null;
    const holiday = holidays.find((h) => h.date === key) || null;
    setSelectedDay({ key, event, holiday, isWeeklyOff: isWeeklyOffKey(key) });
    setHolidayName(holiday?.name || '');
    setHolidayType(holiday?.type || 'company');
  };

  const handleSetHoliday = async (e) => {
    e.preventDefault();
    if (!selectedDay || !holidayName.trim() || busy) return;
    setBusy(true);
    try {
      await createHoliday({ date: selectedDay.key, name: holidayName.trim(), type: holidayType });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['holidays'] }),
        queryClient.invalidateQueries({ queryKey: ['days'] }),
      ]);
      setSelectedDay(null);
      setHolidayName('');
      showToast('Holiday saved');
    } catch (err) {
      showToast(err?.message || 'Could not set holiday');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveHoliday = async (holidayId) => {
    if (!holidayId || busy) return;
    setBusy(true);
    try {
      await deleteHoliday(holidayId);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['holidays'] }),
        queryClient.invalidateQueries({ queryKey: ['days'] }),
      ]);
      setSelectedDay(null);
      showToast('Holiday removed');
    } catch (err) {
      showToast(err?.message || 'Could not remove holiday');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="calendar-card">
      <div className="calendar-head">
        <SectionTitle
          icon={CalendarDays}
          title="Session calendar"
          subtitle={isAdmin ? 'Click any date to view details or set a holiday' : 'Your upcoming morning sessions'}
        />
        <div className="segmented">
          <button type="button" className={view === 'Month' ? 'on' : ''} onClick={() => setView('Month')}>
            Month
          </button>
          <button type="button" className={view === 'List' ? 'on' : ''} onClick={() => setView('List')}>
            List
          </button>
        </div>
      </div>
      <div className="calendar-month">
        <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month" style={{ cursor: 'pointer' }}>
          ‹
        </button>
        <b>{new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(monthCursor)}</b>
        <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month" style={{ cursor: 'pointer' }}>
          ›
        </button>
      </div>
      {view === 'Month' ? (
        <div className="month-grid">
          <div className="weekday-row">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="day-cells">
            {Array.from({ length: totalCells }, (_, i) => {
              const dayNum = i - firstWeekday + 1;
              const d = new Date(year, month, dayNum);
              const inCurrentMonth = d.getMonth() === month && d.getFullYear() === year;
              const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
              const event = days.find((e) => e.date === key);
              const holiday = holidays.find((h) => h.date === key);
              const isWeeklyOff = d.getDay() === 0;
              const isHoliday = Boolean(holiday) || event?.dayType === 'Holiday' || isWeeklyOff;
              const own = !isHoliday && event?.slots?.some((s) => s.internId === user.id);
              const isToday = key === todayKey;

              return (
                <button
                  type="button"
                  key={key}
                  onClick={() => openDayModal(key)}
                  title={
                    holiday
                      ? `Holiday: ${holiday.name}`
                      : isWeeklyOff
                        ? 'Weekly off (Holiday)'
                        : event
                          ? `${event.dayType} (${event.status})`
                          : key
                  }
                  className={`day-cell ${!inCurrentMonth ? 'dim' : ''} ${isToday ? 'today' : ''} ${own ? 'own-day' : ''} ${
                    isHoliday ? 'holiday-day' : ''
                  }`}
                >
                  <span>{d.getDate()}</span>
                  {isHoliday && <i className="holiday-dot" />}
                  {event && !isHoliday && <i className={own ? 'own-dot' : 'session-dot'} />}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="calendar-list">
          {listDates.length ? (
            listDates.map((key) => {
              const d = monthSessions.find((s) => s.date === key);
              const h = monthHolidays.find((hol) => hol.date === key);
              const own = d?.slots?.some((s) => s.internId === user.id);
              return (
                <div key={key} onClick={() => openDayModal(key)} style={{ cursor: 'pointer' }}>
                  <b>{formatDate(key)}</b>
                  <span>
                    {h || d?.dayType === 'Holiday' ? (
                      <Pill tone="gray">Holiday: {h?.name || 'Holiday'}</Pill>
                    ) : own ? (
                      <Pill tone="green">You’re scheduled</Pill>
                    ) : (
                      <Pill>{d?.dayType}</Pill>
                    )}
                  </span>
                </div>
              );
            })
          ) : (
            <Empty icon={CalendarDays} title="No sessions or holidays this month" body="Use ‹ › to browse months or click a date in Month view." />
          )}
        </div>
      )}
      <div className="calendar-legend">
        <span>
          <i className="own-dot" /> Your session
        </span>
        <span>
          <i className="session-dot" /> Session scheduled
        </span>
        <span>
          <i className="holiday-dot" /> Holiday
        </span>
      </div>

      {selectedDay && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle
              icon={CalendarDays}
              title={formatDate(selectedDay.key)}
              subtitle={
                selectedDay.holiday
                  ? `Holiday · ${selectedDay.holiday.type}`
                  : selectedDay.isWeeklyOff
                    ? 'Weekly off (Sunday)'
                    : selectedDay.event
                      ? selectedDay.event.dayType
                      : 'No session scheduled'
              }
            />
            {selectedDay.holiday ? (
              <div className="pres-form">
                <p className="scrum-modal-copy">
                  <b>{selectedDay.holiday.name}</b> ({selectedDay.holiday.type} holiday)
                </p>
                <div className="scrum-modal-actions">
                  <button type="button" className="secondary" onClick={() => setSelectedDay(null)} disabled={busy}>
                    Close
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      className="decline-btn"
                      onClick={() => handleRemoveHoliday(selectedDay.holiday.id)}
                      disabled={busy}
                    >
                      {busy ? 'Removing...' : 'Remove Holiday'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                {selectedDay.event && (
                  <p className="scrum-modal-copy">
                    Session: <b>{selectedDay.event.dayType}</b> · Status: <b>{selectedDay.event.status}</b> (
                    {selectedDay.event.slots?.filter((s) => s.internId).length || 0}/{selectedDay.event.slots?.length || 0} assigned)
                  </p>
                )}
                {isAdmin ? (
                  <form className="pres-form" onSubmit={handleSetHoliday}>
                    <label className="field-label">
                      Holiday name <span className="required">*</span>
                      <input
                        type="text"
                        value={holidayName}
                        onChange={(e) => setHolidayName(e.target.value)}
                        placeholder="e.g. Christmas / Company Holiday"
                        required
                      />
                    </label>
                    <label className="field-label">
                      Holiday type
                      <select value={holidayType} onChange={(e) => setHolidayType(e.target.value)}>
                        <option value="company">Company</option>
                        <option value="national">National</option>
                        <option value="festival">Festival</option>
                      </select>
                    </label>
                    <div className="scrum-modal-actions">
                      <button type="button" className="secondary" onClick={() => setSelectedDay(null)} disabled={busy}>
                        Close
                      </button>
                      <button type="submit" className="primary" disabled={busy || !holidayName.trim()}>
                        {busy ? 'Saving...' : 'Set as Holiday'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="scrum-modal-actions">
                    <button type="button" className="secondary" onClick={() => setSelectedDay(null)}>
                      Close
                    </button>
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      )}
    </Card>
  );
}

function Sessions({ user, days, interns, showToast }) {
  const queryClient = useQueryClient();
  const isManager = user.role === ROLES.ADMIN || user.role === ROLES.ADVISOR;
  const todayKey = dateKey(new Date());
  const upcomingDays = days.filter((day) => day.date >= todayKey);
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()));
  const safeSelectedDate = selectedDate < todayKey ? todayKey : selectedDate;
  const selectedDay = upcomingDays.find((day) => day.date === safeSelectedDate);
  const selectedDateObject = localDate(safeSelectedDate);
  const weekStart = new Date(selectedDateObject);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  const todayDateObject = localDate(todayKey);
  const stripStart = weekStart < todayDateObject ? todayDateObject : weekStart;
  const weekDates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(stripStart);
    date.setDate(date.getDate() + index);
    return dateKey(date);
  });
  const scheduledDates = new Set(upcomingDays.map((day) => day.date));
  const isTodaySelected = safeSelectedDate === todayKey;
  const [assigning, setAssigning] = useState(null);
  const [selectedInternId, setSelectedInternId] = useState('');
  const [requeuePickModal, setRequeuePickModal] = useState(null);
  const [targetSlotKey, setTargetSlotKey] = useState('');
  const [pickInternId, setPickInternId] = useState('');
  const [pickingBusy, setPickingBusy] = useState(false);
  const [attendanceModalOpen, setAttendanceModalOpen] = useState(false);
  const [reschedulingDay, setReschedulingDay] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduleBusy, setRescheduleBusy] = useState(false);

  useEffect(() => {
    if (!assigning) return undefined;
    const mainColumn = document.querySelector('.main-column');
    const previousBodyOverflow = document.body.style.overflow;
    const previousMainOverflow = mainColumn?.style.overflowY;
    document.body.style.overflow = 'hidden';
    if (mainColumn) mainColumn.style.overflowY = 'hidden';
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      if (mainColumn) mainColumn.style.overflowY = previousMainOverflow;
    };
  }, [assigning]);

  const { data: requeueData } = useQuery({
    queryKey: ['requeue'],
    queryFn: () => getRequeueList(),
    enabled: isManager,
  });

  const candidates = requeueData?.candidates || [];
  const requeueCandidates = requeueData?.requeueCandidates || [];
  const presentCandidates = requeueData?.presentCandidates || [];
  const postponedSlots = requeueData?.postponedSlots || [];
  const poolMode = requeueData?.poolMode || (requeueCandidates.length ? 'requeue' : 'present');
  const attendanceDateLabel = requeueData?.attendanceDate ? formatDate(requeueData.attendanceDate) : 'today';
  const modalCandidates =
    postponedSlots.length === 0 && requeueCandidates.length > 0 && presentCandidates.length > 0
      ? [
          ...requeueCandidates,
          ...presentCandidates.filter((p) => !requeueCandidates.some((r) => r.internId === p.internId)),
        ]
      : candidates;
  const targetSlots = requeueData?.targetSlots || [];
  const prioritizedTargets = [
    ...targetSlots.filter((s) => s.status === 'Postponed'),
    ...targetSlots.filter((s) => s.status !== 'Postponed'),
  ];

  const invalidateSessionQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['days'] }),
      queryClient.invalidateQueries({ queryKey: ['requeue'] }),
      queryClient.invalidateQueries({ queryKey: ['analytics'] }),
    ]);
  };

  const handleRefresh = async () => {
    await invalidateSessionQueries();
    showToast('Session plan refreshed');
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!assigning) return;
    try {
      await assignSlot({
        sessionId: assigning.dayId,
        slotId: assigning.slotId,
        internId: selectedInternId || null,
      });
      await invalidateSessionQueries();
      setAssigning(null);
      showToast(selectedInternId ? 'Slot assigned' : 'Slot unassigned');
    } catch (err) {
      showToast(err?.message || 'Could not update slot');
    }
  };

  const handleComplete = async (dayId, slotId, nextStatus) => {
    try {
      await completeSlot({ sessionId: dayId, slotId, status: nextStatus });
      await invalidateSessionQueries();
      showToast(`Slot marked ${nextStatus}`);
    } catch (err) {
      showToast(err?.message || 'Could not complete slot');
    }
  };

  const openPickModal = ({ internId = '', slotKey = '' } = {}) => {
    const defaultSlot = slotKey || (prioritizedTargets[0] ? `${prioritizedTargets[0].sessionId}::${prioritizedTargets[0].slotId}` : '');
    setTargetSlotKey(defaultSlot);
    setPickInternId(internId);
    setRequeuePickModal({ mode: internId ? 'manual' : 'random' });
  };

  const openRescheduleModal = (day) => {
    setReschedulingDay(day);
    setRescheduleDate(day.date);
    setRescheduleReason('');
  };

  const handleRescheduleDay = async (e) => {
    e.preventDefault();
    if (!reschedulingDay || !rescheduleDate || rescheduleBusy) return;
    setRescheduleBusy(true);
    try {
      const updated = await rescheduleSession({
        sessionId: reschedulingDay.id,
        date: rescheduleDate,
        reason: rescheduleReason,
      });
      await Promise.all([invalidateSessionQueries(), queryClient.invalidateQueries({ queryKey: ['picker'] })]);
      setSelectedDate(updated.date || rescheduleDate);
      setReschedulingDay(null);
      showToast(`Session rescheduled to ${formatDate(updated.date || rescheduleDate)}`);
    } catch (err) {
      showToast(err?.message || 'Could not reschedule session day');
    } finally {
      setRescheduleBusy(false);
    }
  };

  const handleConfirmRequeuePick = async (e) => {
    e.preventDefault();
    if (!targetSlotKey || pickingBusy) return;
    const [sessionId, slotId] = targetSlotKey.split('::');
    setPickingBusy(true);
    try {
      const res = await pickFromRequeue({
        sessionId,
        slotId,
        internId: pickInternId || undefined,
      });
      await invalidateSessionQueries();
      setRequeuePickModal(null);
      showToast(`Picked ${res.pickedInternName} for the slot`);
    } catch (err) {
      showToast(err?.message || 'Could not pick intern');
    } finally {
      setPickingBusy(false);
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="YOUR SCHEDULE"
        title="Morning sessions"
        subtitle="Choose a date to view its morning session plan."
        action={
          <button className="secondary" onClick={handleRefresh}>
            <CalendarDays size={16} /> Refresh
          </button>
        }
      />

      {isManager && user.role !== ROLES.ADMIN && user.role !== ROLES.ADVISOR && (
        <Card className="queue-card" style={{ marginBottom: 20 }}>
          <SectionTitle
            icon={Clock3}
            title={poolMode === 'present' ? 'Present interns (No postponed students)' : 'Postponed & Needs Improvement'}
            subtitle={
              poolMode === 'present'
                ? `No postponed or needs-improvement students right now — using present interns (${attendanceDateLabel}) to fill slots.`
                : 'Pick interns from postponed sessions or Needs Improvement presentations to fill postponed/open slots'
            }
            count={candidates.length}
            action={
              <div className="inline-actions">
                {isTodaySelected && (
                  <button type="button" className="secondary small-btn" onClick={() => setAttendanceModalOpen(true)}>
                    <CheckSquare size={14} /> Set present
                  </button>
                )}
                {candidates.length > 0 && prioritizedTargets.length > 0 && (
                  <button type="button" className="primary small-btn" onClick={() => openPickModal()}>
                    <Shuffle size={14} /> {poolMode === 'present' ? 'Pick from present' : 'Pick for postponed slot'}
                  </button>
                )}
              </div>
            }
          />
          {candidates.length ? (
            candidates.map((c) => (
              <div className="people-row" key={c.internId}>
                <div className="avatar small-avatar">
                  {c.internName
                    .split(' ')
                    .map((v) => v[0])
                    .join('')}
                </div>
                <div className="people-name">
                  <b>{c.internName}</b>
                  <small>{c.advisorName || 'No advisor'}</small>
                </div>
                <div className="inline-actions" style={{ flexWrap: 'wrap' }}>
                  {c.sources.map((src, idx) => (
                    <Pill key={idx} tone={src.kind === 'postponed' ? 'amber' : src.kind === 'present' ? 'green' : 'violet'}>
                      {src.label}
                    </Pill>
                  ))}
                </div>
                <button
                  type="button"
                  className="approve-btn"
                  disabled={prioritizedTargets.length === 0}
                  onClick={() => openPickModal({ internId: c.internId })}
                >
                  Pick for slot <span>→</span>
                </button>
              </div>
            ))
          ) : (
            <div style={{ display: 'grid', gap: 12, justifyItems: 'center' }}>
              <Empty
                icon={Clock3}
                title="No postponed or present interns yet"
                body={
                  isTodaySelected
                    ? "When there are no postponed students, set today's present interns so they appear here for picking."
                    : 'Set present is available only for today.'
                }
              />
              {isTodaySelected && (
                <button type="button" className="primary small-btn" onClick={() => setAttendanceModalOpen(true)}>
                  <CheckSquare size={14} /> Set present
                </button>
              )}
            </div>
          )}
        </Card>
      )}

      <Card className="session-date-picker">
        <div className="session-date-picker-head">
          <div>
            <span className="eyebrow">SESSION DATE</span>
            <strong>{new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(selectedDateObject)}</strong>
          </div>
          <div className="session-date-controls">
            <button
              type="button"
              className="icon-button"
              aria-label="Previous day"
              disabled={safeSelectedDate <= todayKey}
              onClick={() => {
                const prev = dateKey(new Date(selectedDateObject.getTime() - 86400000));
                setSelectedDate(prev < todayKey ? todayKey : prev);
              }}
            >
              <ChevronLeft size={18} />
            </button>
            <label className="session-date-input-label">
              <span className="sr-only">Choose session date</span>
              <input
                type="date"
                min={todayKey}
                value={safeSelectedDate}
                onChange={(event) => {
                  if (!event.target.value) return;
                  setSelectedDate(event.target.value < todayKey ? todayKey : event.target.value);
                }}
              />
            </label>
            <button
              type="button"
              className="icon-button"
              aria-label="Next day"
              onClick={() => setSelectedDate(dateKey(new Date(selectedDateObject.getTime() + 86400000)))}
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
        <div className="session-date-strip" role="group" aria-label="Upcoming dates">
          {weekDates.map((date) => {
            const dateObject = localDate(date);
            const isSelected = date === safeSelectedDate;
            const hasSession = scheduledDates.has(date);
            return (
              <button
                type="button"
                key={date}
                className={`session-date-option ${isSelected ? 'selected' : ''} ${hasSession ? 'has-session' : ''}`}
                aria-pressed={isSelected}
                aria-label={`${new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(dateObject)}${hasSession ? ', session scheduled' : ''}`}
                onClick={() => setSelectedDate(date)}
              >
                <span>{new Intl.DateTimeFormat('en', { weekday: 'short' }).format(dateObject)}</span>
                <b>{dateObject.getDate()}</b>
                {hasSession && <i aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <div className="session-date-legend"><i aria-hidden="true" /> Session scheduled</div>
      </Card>

      {!selectedDay ? (
        <Card>
          <Empty
            icon={CalendarDays}
            title={upcomingDays.length ? 'No session scheduled for this date' : 'No upcoming session days scheduled'}
            body={upcomingDays.length ? 'Choose a highlighted date to view a scheduled morning session.' : 'Admins can create or generate session days from the Schedule page.'}
          />
        </Card>
      ) : (
        <div className="session-days">
          {[selectedDay].map((day) => (
            <Card className="day-card" key={day.id}>
              <div className="day-card-head">
                <div className="date-stamp">
                  <b>{localDate(day.date).getDate()}</b>
                  <small>{new Intl.DateTimeFormat('en', { month: 'short' }).format(localDate(day.date))}</small>
                </div>
                <div className="day-date">
                  <div>
                    <b>{formatDate(day.date)}</b>
                    <span> · {new Intl.DateTimeFormat('en', { weekday: 'long' }).format(localDate(day.date))}</span>
                  </div>
                  <div className="day-tags">
                    <Pill tone="green">{day.dayType}</Pill>
                  </div>
                </div>
                <div className="inline-actions" style={{ alignItems: 'center' }}>
                  {isManager && day.date === todayKey && (
                    <button type="button" className="secondary small-btn" onClick={() => setAttendanceModalOpen(true)}>
                      <CheckSquare size={14} /> Set present
                    </button>
                  )}
                  {isManager && day.status !== 'Locked' && day.status !== 'Completed' && day.dayType !== 'Holiday' && (
                    <button type="button" className="secondary small-btn" onClick={() => openRescheduleModal(day)}>
                      <CalendarDays size={14} /> Reschedule
                    </button>
                  )}
                  <Pill tone="blue">{day.status}</Pill>
                </div>
              </div>
              <div className="day-title">
                <div>
                  <h3>Bridgeon Morning Session</h3>
                  <p>
                    {day.dayType === 'Random pick day'
                      ? 'Random pick day: Host and 5 quotes picked live'
                      : 'A good morning starts with a good conversation.'}
                  </p>
                </div>
                <div className="day-summary">
                  <b>
                    {day.slots.filter((s) => s.internId).length}/{day.slots.length}
                  </b>
                  <span>assigned</span>
                  <b>
                    {day.slots.filter((s) => s.status === 'Acknowledged' || s.status === 'Presented').length}/{day.slots.length}
                  </b>
                  <span>acknowledged</span>
                </div>
              </div>
              <div className={`slot-table ${isManager ? 'has-actions' : ''}`}>
                <div className="slot-table-head">
                  <span>SESSION SLOT</span>
                  <span>ASSIGNED INTERN</span>
                  <span>ADVISOR GROUP</span>
                  <span>STATUS</span>
                  {isManager && <span>ACTION</span>}
                </div>
                {day.slots.map((s, i) => {
                  const slotAdvisorId =
                    s.advisorId ||
                    (s.internId ? interns.find((item) => item.id === s.internId)?.advisorId : null);
                  const canActOnSlot =
                    user.role === ROLES.ADMIN || !s.internId || slotAdvisorId === user.id;
                  const canEditSlot =
                    canActOnSlot &&
                    day.status !== 'Locked' &&
                    day.dayType !== 'Holiday' &&
                    (day.status !== 'Completed' || s.status === 'Postponed');
                  return (
                    <div className="slot-line" key={s.id}>
                      <div className="slot-name">
                        <span className="slot-num">{String(i + 1).padStart(2, '0')}</span>
                        <b>{s.type}</b>
                      </div>
                      <div className="assigned-name">
                        {s.internId === user.id ? (
                          <>
                            <b>{s.internName}</b>
                            <span className="you-tag">YOU</span>
                          </>
                        ) : isManager ? (
                          s.internName || <span className="muted">Unassigned</span>
                        ) : s.assigned ? (
                          'Assigned'
                        ) : (
                          <span className="muted">—</span>
                        )}
                      </div>
                      <div className="advisor-tag">{s.advisorName || '—'}</div>
                      <Pill
                        tone={
                          s.status === 'Assigned' || s.status === 'Presented'
                            ? 'green'
                            : s.status === 'Postponed'
                              ? 'amber'
                              : s.status === 'Unassigned'
                                ? 'gray'
                                : 'blue'
                        }
                      >
                        {s.status}
                      </Pill>
                      {isManager && (
                        <div className="slot-actions">
                          {canEditSlot ? (
                            <>
                              <button
                                className="text-button"
                                onClick={() => {
                                  setAssigning({ dayId: day.id, slotId: s.id, type: s.type });
                                  setSelectedInternId(s.internId || '');
                                }}
                              >
                                {s.internId ? 'Reassign' : 'Assign'}
                              </button>
                              {(s.status === 'Postponed' || !s.internId) && modalCandidates.length > 0 && (
                                <button
                                  className="text-button"
                                  onClick={() => openPickModal({ slotKey: `${day.id}::${s.id}` })}
                                >
                                  Pick from queue
                                </button>
                              )}
                              {s.internId && s.status !== 'Presented' && (
                                <button className="text-button" onClick={() => handleComplete(day.id, s.id, 'presented')}>
                                  Mark presented
                                </button>
                              )}
                              {s.internId && s.status !== 'Presented' && s.status !== 'Postponed' && (
                                <button className="text-button" onClick={() => handleComplete(day.id, s.id, 'postponed')}>
                                  Postpone
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="muted">—</span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}

      {assigning && createPortal(
        <div className="scrum-modal-backdrop assign-intern-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal assign-intern-modal">
            <SectionTitle icon={Users} title={`Assign ${assigning.type}`} subtitle="Select an active intern or clear assignment" />
            <form className="pres-form" onSubmit={handleAssign}>
              <label className="field-label">
                Intern
                <select value={selectedInternId} onChange={(e) => setSelectedInternId(e.target.value)}>
                  <option value="">Unassign slot</option>
                  {interns
                    .filter((i) => i.active !== false)
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.advisorName || 'No advisor'})
                      </option>
                    ))}
                </select>
              </label>
              <div className="scrum-modal-actions">
                <button type="button" className="secondary" onClick={() => setAssigning(null)}>
                  Cancel
                </button>
                <button type="submit" className="primary">
                  Save
                </button>
              </div>
            </form>
          </Card>
        </div>,
        document.body,
      )}

      {requeuePickModal && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle
              icon={Shuffle}
              title="Pick intern for postponed/open slot"
              subtitle="Choose a target slot and either pick an intern or pick randomly from the list"
            />
            <form className="pres-form" onSubmit={handleConfirmRequeuePick}>
              <label className="field-label">
                Target slot
                <select value={targetSlotKey} onChange={(e) => setTargetSlotKey(e.target.value)} required>
                  {prioritizedTargets.map((s) => (
                    <option key={`${s.sessionId}::${s.slotId}`} value={`${s.sessionId}::${s.slotId}`}>
                      {formatDate(s.date)} · {s.type} ({s.status}
                      {s.internName ? ` — ${s.internName}` : ''})
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                {poolMode === 'present' ? 'Present intern' : 'Intern from queue'}
                <select value={pickInternId} onChange={(e) => setPickInternId(e.target.value)}>
                  <option value="">
                    {poolMode === 'present'
                      ? 'Random pick from present interns'
                      : 'Random pick from Postponed & Needs Improvement list'}
                  </option>
                  {modalCandidates.map((c) => (
                    <option key={c.internId} value={c.internId}>
                      {c.internName} (
                      {c.sources
                        .map((src) =>
                          src.kind === 'postponed'
                            ? 'Postponed'
                            : src.kind === 'present'
                              ? 'Present'
                              : 'Needs Improvement',
                        )
                        .join(', ')}
                      )
                    </option>
                  ))}
                </select>
              </label>
              <div className="scrum-modal-actions">
                <button type="button" className="secondary" onClick={() => setRequeuePickModal(null)} disabled={pickingBusy}>
                  Cancel
                </button>
                <button type="submit" className="primary" disabled={!targetSlotKey || pickingBusy}>
                  <Shuffle size={15} /> {pickingBusy ? 'Picking...' : pickInternId ? 'Assign selected intern' : 'Random pick'}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <AttendanceModal
        open={attendanceModalOpen}
        onClose={() => setAttendanceModalOpen(false)}
        initialDate={todayKey}
        lockDate
        showToast={showToast}
        onSaved={invalidateSessionQueries}
      />

      {reschedulingDay && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle
              icon={CalendarDays}
              title="Reschedule session day"
              subtitle={`Currently scheduled for ${formatDate(reschedulingDay.date)}`}
            />
            <form className="pres-form" onSubmit={handleRescheduleDay}>
              <label className="field-label">
                New date
                <input
                  type="date"
                  min={todayKey}
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  required
                />
              </label>
              <label className="field-label">
                Reason <span className="optional">OPTIONAL</span>
                <input
                  type="text"
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  placeholder="e.g. Mentor availability or schedule adjustment"
                />
              </label>
              <div className="scrum-modal-actions">
                <button type="button" className="secondary" onClick={() => setReschedulingDay(null)} disabled={rescheduleBusy}>
                  Cancel
                </button>
                <button type="submit" className="primary" disabled={!rescheduleDate || rescheduleBusy}>
                  <CalendarDays size={15} /> {rescheduleBusy ? 'Rescheduling...' : 'Confirm reschedule'}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </>
  );
}

function Picker({ user, days, showToast }) {
  const queryClient = useQueryClient();
  const randomDays = days.filter((d) => d.dayType === 'Random pick day');
  const [selectedDate, setSelectedDate] = useState('');
  const activeDate = selectedDate || randomDays[0]?.date || '';
  const [onlyUnpresented, setOnlyUnpresented] = useState(false);
  const [pendingSpin, setPendingSpin] = useState(null);
  const [spinning, setSpinning] = useState(false);
  const [editingAttendance, setEditingAttendance] = useState(false);
  const [presentIds, setPresentIds] = useState([]);

  const { data: state } = useQuery({
    queryKey: ['picker', activeDate],
    queryFn: () => getPickerState(activeDate),
    enabled: Boolean(activeDate),
  });

  const isManager = user.role === ROLES.ADMIN || user.role === ROLES.ADVISOR;

  const handleSpin = async () => {
    if (!activeDate || spinning) return;
    setSpinning(true);
    try {
      const spinRes = await spinPicker({ date: activeDate, onlyUnpresented });
      setPendingSpin(spinRes);
      await queryClient.invalidateQueries({ queryKey: ['picker', activeDate] });
      showToast(`Picked ${spinRes.winnerName} for ${spinRes.slotType}`);
    } catch (err) {
      showToast(err?.message || 'Could not spin picker');
    } finally {
      setSpinning(false);
    }
  };

  const handleConfirm = async () => {
    if (!pendingSpin) return;
    try {
      await confirmPicker({ date: activeDate, spinId: pendingSpin.spinId });
      setPendingSpin(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['picker', activeDate] }),
        queryClient.invalidateQueries({ queryKey: ['days'] }),
      ]);
      showToast('Pick confirmed');
    } catch (err) {
      showToast(err?.message || 'Could not confirm pick');
    }
  };

  const handleUndo = async () => {
    try {
      await undoPicker({ date: activeDate, reason: 'Adjusted during live session' });
      setPendingSpin(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['picker', activeDate] }),
        queryClient.invalidateQueries({ queryKey: ['days'] }),
      ]);
      showToast('Last pick undone');
    } catch (err) {
      showToast(err?.message || 'Could not undo');
    }
  };

  const handleSaveAttendance = async (e) => {
    e.preventDefault();
    try {
      await updatePickerAttendance({ date: activeDate, presentIds });
      setEditingAttendance(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['picker', activeDate] }),
        queryClient.invalidateQueries({ queryKey: ['attendance'] }),
        queryClient.invalidateQueries({ queryKey: ['requeue'] }),
      ]);
      showToast('Attendance updated');
    } catch (err) {
      showToast(err?.message || 'Could not update attendance');
    }
  };

  if (!randomDays.length || !state) {
    return (
      <>
        <PageHeading
          eyebrow="LIVE RANDOM PICKER"
          title="Let’s see who’s up next."
          subtitle="Every intern gets a fair chance. The picker is live for everyone."
        />
        <Card>
          <Empty icon={Shuffle} title="No random-pick day scheduled" body="An admin can create a Random pick day from the Schedule page." />
        </Card>
      </>
    );
  }

  const slots = ['Host', 'Quote 1', 'Quote 2', 'Quote 3', 'Quote 4', 'Quote 5'];
  const pickedList = state.picked || [];
  const attendance = state.attendance || [];
  const centerName = pendingSpin?.winnerName || state.pendingWinnerName || pickedList[pickedList.length - 1]?.internName || 'Ready to spin';

  return (
    <>
      <PageHeading
        eyebrow="LIVE RANDOM PICKER"
        title="Let’s see who’s up next."
        subtitle="Every intern gets a fair chance. The picker is live for everyone."
        action={
          <div className="inline-actions">
            {randomDays.length > 1 && (
              <select value={activeDate} onChange={(e) => setSelectedDate(e.target.value)}>
                {randomDays.map((d) => (
                  <option key={d.id} value={d.date}>
                    {formatDate(d.date)}
                  </option>
                ))}
              </select>
            )}
            <div className="live-pill">
              <i /> LIVE
            </div>
          </div>
        }
      />
      <div className="picker-grid">
        <Card className="picker-machine-card">
          <div className="picker-head">
            <div>
              <span className="eyebrow">RANDOM PICK DAY</span>
              <h3>Picking: {state.currentSlot || 'All picks complete'}</h3>
              <p>
                {pickedList.length} confirmed · {state.present} present
              </p>
            </div>
            <Pill tone="violet">{formatDate(state.date)}</Pill>
          </div>
          <div className={`reel ${spinning ? 'spin' : ''}`}>
            <div className="reel-fade top" />
            <div className="reel-track">
              <div className="reel-item">{attendance[0]?.internName || '—'}</div>
              <div className="reel-center">
                <span>{centerName}</span>
              </div>
              <div className="reel-item">{attendance[1]?.internName || '—'}</div>
            </div>
            <div className="reel-fade bottom" />
          </div>
          {isManager ? (
            <div className="picker-controls">
              <div className="inline-actions">
                <button className="primary spin-button" onClick={handleSpin} disabled={spinning || !state.currentSlot || Boolean(pendingSpin)}>
                  <Shuffle size={17} />
                  {spinning ? 'Picking...' : !state.currentSlot ? 'Picks complete' : `Spin for ${state.currentSlot}`}
                </button>
                {pendingSpin && (
                  <button className="approve-btn" onClick={handleConfirm}>
                    Confirm {pendingSpin.winnerName}
                  </button>
                )}
                {(pendingSpin || pickedList.length > 0) && (
                  <button className="secondary" onClick={handleUndo}>
                    Undo
                  </button>
                )}
              </div>
              <p>
                {state.runBy ? `Run by ${state.runBy} · ` : ''}Server synced <span>·</span> Undo available
              </p>
            </div>
          ) : (
            <div className="readonly-note">
              <Activity size={16} /> Live view · {state.spinning ? 'Picking in progress' : 'Watching the live picker'}
            </div>
          )}
          <div className="picker-options">
            <label>
              <input type="checkbox" checked={onlyUnpresented} onChange={(e) => setOnlyUnpresented(e.target.checked)} /> Only interns yet to present this cycle
            </label>
            <div>
              {state.present} present <span>·</span> {Math.max(0, state.present - pickedList.length)} remaining
            </div>
          </div>
        </Card>
        <Card className="today-picks">
          <SectionTitle icon={ClipboardList} title="Today’s picks" subtitle="The live results for today" count={slots.length} />
          {slots.map((slot, i) => {
            const pick = pickedList.find((p) => p.slotIndex === i);
            return (
              <div className={`pick-row ${pick ? 'picked' : ''}`} key={slot}>
                <div className="pick-order">{String(i + 1).padStart(2, '0')}</div>
                <div>
                  <small>{pick?.slotType || slot}</small>
                  <b>{pick?.internName || 'Waiting for a pick'}</b>
                </div>
                {pick ? <Pill tone="green">Picked</Pill> : <Pill tone="gray">Waiting</Pill>}
              </div>
            );
          })}
        </Card>
      </div>
      <Card className="attendance-card">
        <SectionTitle
          icon={Users}
          title="Today’s attendance"
          subtitle="Only present interns can be picked"
          action={
            isManager && (
              <button
                className="secondary small-btn"
                onClick={() => {
                  setPresentIds(attendance.filter((a) => a.present && a.internId).map((a) => a.internId));
                  setEditingAttendance(true);
                }}
              >
                Edit attendance
              </button>
            )
          }
        />
        <div className="attendance-people">
          {attendance.map((row, idx) => (
            <div key={row.internId || idx} className={`person-chip ${row.present ? 'present' : ''}`}>
              <span className="avatar small-avatar">
                {(row.internName || 'I')
                  .split(' ')
                  .map((v) => v[0])
                  .join('')}
              </span>
              <span>{row.internName}</span>
              {row.present ? <Check size={14} /> : <span className="muted">—</span>}
            </div>
          ))}
        </div>
      </Card>

      {editingAttendance && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle icon={Users} title="Mark present interns" subtitle={formatDate(activeDate)} />
            <form className="pres-form" onSubmit={handleSaveAttendance}>
              <div style={{ maxHeight: 280, overflowY: 'auto', display: 'grid', gap: 8 }}>
                {attendance
                  .filter((a) => a.internId)
                  .map((a) => {
                    const checked = presentIds.includes(a.internId);
                    return (
                      <label key={a.internId} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setPresentIds((prev) =>
                              e.target.checked ? [...prev, a.internId] : prev.filter((id) => id !== a.internId),
                            )
                          }
                        />
                        <span>{a.internName}</span>
                      </label>
                    );
                  })}
              </div>
              <div className="scrum-modal-actions">
                <button type="button" className="secondary" onClick={() => setEditingAttendance(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary">
                  Save attendance
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </>
  );
}

function Requests({ user, days, requests, showToast }) {
  const queryClient = useQueryClient();
  const isIntern = user.role === ROLES.INTERN;
  const myDays = days.filter((d) => d.slots.some((s) => s.internId === user.id));
  const [sessionDate, setSessionDate] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const selectedDate = sessionDate || myDays[0]?.date || '';

  const handleSubmit = async () => {
    if (!selectedDate || !reason || busy) return;
    setBusy(true);
    try {
      await createExtension({ sessionDate: selectedDate, reason, note });
      await queryClient.invalidateQueries({ queryKey: ['requests'] });
      setReason('');
      setNote('');
      showToast('Extension request sent to your advisor');
    } catch (err) {
      showToast(err?.message || 'Could not submit request');
    } finally {
      setBusy(false);
    }
  };

  const handleDecision = async (id, decision) => {
    try {
      await decideExtension({ id, decision });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['requests'] }),
        queryClient.invalidateQueries({ queryKey: ['days'] }),
      ]);
      showToast(`Request ${decision === 'approve' ? 'approved' : 'declined'}`);
    } catch (err) {
      showToast(err?.message || 'Could not decide request');
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="EXTENSION CENTER"
        title={isIntern ? 'My extension requests' : 'Request center'}
        subtitle={
          isIntern
            ? 'Ask for more time when you need it. Your advisor will review your request.'
            : 'Review extension requests from your intern group.'
        }
      />
      {isIntern && (
        <div className="request-layout">
          <Card className="request-form-card">
            <SectionTitle icon={Clock3} title="Request an extension" subtitle="Approved requests move you to the end of this cycle." />
            <label className="field-label">
              Session date
              <select value={selectedDate} onChange={(e) => setSessionDate(e.target.value)} disabled={myDays.length === 0}>
                {myDays.length === 0 ? (
                  <option value="">No assigned sessions</option>
                ) : (
                  myDays.map((d) => (
                    <option key={d.id} value={d.date}>
                      {formatDate(d.date)}
                    </option>
                  ))
                )}
              </select>
            </label>
            <label className="field-label">
              Reason for your request <span className="required">*</span>
              <select value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="">Choose a reason</option>
                <option>University examination</option>
                <option>Illness or medical appointment</option>
                <option>Family commitment</option>
                <option>Other</option>
              </select>
            </label>
            <label className="field-label">
              Add a note <span className="optional">OPTIONAL</span>
              <textarea rows="3" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a little more context for your advisor…" />
            </label>
            <div className="form-note">
              <CircleHelp size={17} />
              <span>If approved, you’ll move to the end of this cycle’s rotation. Your slot will be reassigned.</span>
            </div>
            <button className="primary" disabled={!reason || !selectedDate || busy} onClick={handleSubmit}>
              {busy ? 'Sending...' : 'Send request'} <span>→</span>
            </button>
          </Card>
          <Card>
            <SectionTitle icon={ClipboardList} title="Request history" subtitle="Updates on your past requests" />
            {requests.length ? (
              requests.map((r) => (
                <div className="history-item" key={r.id}>
                  <div className="history-top">
                    <b>{r.reason}</b>
                    <Pill tone={r.status === 'Pending' ? 'amber' : r.status === 'Approved' ? 'green' : 'gray'}>{r.status}</Pill>
                  </div>
                  <span>{formatDate(r.date)}</span>
                  <p>{r.note || r.decisionComment || 'Submitted to advisor.'}</p>
                </div>
              ))
            ) : (
              <Empty icon={ClipboardList} title="No requests yet" body="Your submitted extension requests will appear here." />
            )}
          </Card>
        </div>
      )}
      {!isIntern && (
        <Card>
          <SectionTitle
            icon={Clock3}
            title="Extension requests"
            subtitle="Review and respond to extension requests"
            count={requests.filter((r) => r.status === 'Pending').length}
          />
          {requests.length ? (
            <>
              <div className="table-head">
                <span>INTERN</span>
                <span>SESSION DATE</span>
                <span>REASON</span>
                <span>STATUS</span>
                <span>ACTION</span>
              </div>
              {requests.map((r) => (
                <div className="admin-table-row" key={r.id}>
                  <b>{r.internName}</b>
                  <span>{formatDate(r.date)}</span>
                  <span>{r.reason}</span>
                  <Pill tone={r.status === 'Pending' ? 'amber' : r.status === 'Approved' ? 'green' : 'gray'}>{r.status}</Pill>
                  <div className="inline-actions">
                    {r.status === 'Pending' ? (
                      <>
                        <button className="approve-btn" onClick={() => handleDecision(r.id, 'approve')}>
                          Approve
                        </button>
                        <button className="decline-btn" onClick={() => handleDecision(r.id, 'reject')}>
                          Decline
                        </button>
                      </>
                    ) : (
                      <span className="muted">Decided</span>
                    )}
                  </div>
                </div>
              ))}
            </>
          ) : (
            <Empty icon={Clock3} title="No extension requests" body="Requests submitted by interns will appear here." />
          )}
        </Card>
      )}
    </>
  );
}

function Schedule({ user, days, interns, showToast }) {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [newDate, setNewDate] = useState('');
  const [newType, setNewType] = useState('normal');
  const [newAutoFill, setNewAutoFill] = useState(true);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [genFrom, setGenFrom] = useState(() => dateKey(new Date()));
  const [genTo, setGenTo] = useState(() => dateKey(new Date(Date.now() + 6 * 86400000)));
  const [genType, setGenType] = useState('normal');
  const [genAutoFill, setGenAutoFill] = useState(true);
  const [genBusy, setGenBusy] = useState(false);

  const openSlots = days.reduce((acc, d) => acc + d.slots.filter((s) => !s.internId).length, 0);

  const handleAutoFillNext = async () => {
    try {
      const res = await autoFillNextSession();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['days'] }),
        queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      ]);
      showToast(`Auto-filled ${res.assignedCount} slots on ${formatDate(res.session?.date)}`);
    } catch (err) {
      showToast(err?.message || 'Could not auto-fill next day');
    }
  };

  const handleCreateSession = async (e) => {
    e.preventDefault();
    if (!newDate) return;
    try {
      await createSession({ date: newDate, dayType: newType, autoFill: newType === 'normal' && newAutoFill });
      await queryClient.invalidateQueries({ queryKey: ['days'] });
      setCreateOpen(false);
      setNewDate('');
      showToast('Session day created');
    } catch (err) {
      showToast(err?.message || 'Could not create session day');
    }
  };

  const handleGenerateRange = async (e) => {
    e.preventDefault();
    if (!genFrom || !genTo || genBusy) return;
    setGenBusy(true);
    try {
      const res = await generateSessions({
        from: genFrom,
        to: genTo,
        dayType: genType,
        autoFill: genType === 'normal' && genAutoFill,
      });
      await queryClient.invalidateQueries({ queryKey: ['days'] });
      setGenerateOpen(false);
      showToast(`Generated ${res.createdCount} working session day${res.createdCount === 1 ? '' : 's'}`);
    } catch (err) {
      showToast(err?.message || 'Could not generate sessions');
    } finally {
      setGenBusy(false);
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="MORNING SESSION SCHEDULE"
        title="Morning session schedule"
        subtitle="Auto-generate fair advisor-rotated sessions, reschedule days, and keep things balanced."
        action={
          <div className="inline-actions">
            <button className="secondary" onClick={() => setCreateOpen(true)}>
              + Add session day
            </button>
            <button className="secondary" onClick={() => setGenerateOpen(true)}>
              <CalendarDays size={16} /> Auto-generate range
            </button>
            <button className="primary" onClick={handleAutoFillNext}>
              Auto-fill next day <Sparkles size={16} />
            </button>
          </div>
        }
      />
      <div className="schedule-stats">
        <Stat icon={CalendarDays} label="SESSION DAYS" value={String(days.length)} />
        <Stat icon={Users} label="INTERNS IN CYCLE" value={String(interns.length)} tone="green" />
        <Stat icon={Clock3} label="OPEN SLOTS" value={String(openSlots)} tone="pink" />
      </div>
      <Sessions user={user} days={days} interns={interns} showToast={showToast} />

      {createOpen && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle icon={CalendarDays} title="Create session day" subtitle="Add a normal or random-pick session" />
            <form className="pres-form" onSubmit={handleCreateSession}>
              <label className="field-label">
                Date
                <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} required />
              </label>
              <label className="field-label">
                Day type
                <select value={newType} onChange={(e) => setNewType(e.target.value)}>
                  <option value="normal">Normal day</option>
                  <option value="random">Random pick day</option>
                </select>
              </label>
              {newType === 'normal' && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={newAutoFill} onChange={(e) => setNewAutoFill(e.target.checked)} />
                  <span>Auto-assign interns fairly by advisor rotation</span>
                </label>
              )}
              <div className="scrum-modal-actions">
                <button type="button" className="secondary" onClick={() => setCreateOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary">
                  Create
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {generateOpen && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle
              icon={Sparkles}
              title="Auto-generate morning sessions"
              subtitle="Creates Mon–Sat sessions and assigns interns fairly across advisors (equal opportunity cycle)"
            />
            <form className="pres-form" onSubmit={handleGenerateRange}>
              <label className="field-label">
                From date
                <input type="date" value={genFrom} onChange={(e) => setGenFrom(e.target.value)} required />
              </label>
              <label className="field-label">
                To date
                <input type="date" value={genTo} onChange={(e) => setGenTo(e.target.value)} required />
              </label>
              <label className="field-label">
                Day type
                <select value={genType} onChange={(e) => setGenType(e.target.value)}>
                  <option value="normal">Normal day</option>
                  <option value="random">Random pick day</option>
                </select>
              </label>
              {genType === 'normal' && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                  <input type="checkbox" checked={genAutoFill} onChange={(e) => setGenAutoFill(e.target.checked)} />
                  <span>Auto-fill slots by advisor rotation &amp; intern balance</span>
                </label>
              )}
              <div className="scrum-modal-actions">
                <button type="button" className="secondary" onClick={() => setGenerateOpen(false)} disabled={genBusy}>
                  Cancel
                </button>
                <button type="submit" className="primary" disabled={genBusy}>
                  <Sparkles size={15} /> {genBusy ? 'Generating...' : 'Generate sessions'}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </>
  );
}

function Admin({ user, advisors, interns, holidays, showToast }) {
  const queryClient = useQueryClient();
  const isAdmin = user?.role === ROLES.ADMIN;
  const availableTabs = isAdmin
    ? ['Advisors', 'Interns', 'Attendance', 'Holidays', 'Settings', 'Audit log']
    : ['Interns', 'Attendance', 'Audit log'];
  const [tab, setTab] = useState(isAdmin ? 'Advisors' : 'Interns');
  const [formModal, setFormModal] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [advisorId, setAdvisorId] = useState('');
  const [rotationOrder, setRotationOrder] = useState('');
  const [active, setActive] = useState(true);
  const [holDate, setHolDate] = useState('');
  const [holType, setHolType] = useState('company');
  const [busy, setBusy] = useState(false);

  const settings = useQuery({ queryKey: ['settings'], queryFn: getSettings, enabled: isAdmin }).data;
  const auditLogs = useQuery({ queryKey: ['audit-log'], queryFn: () => getAuditLogs(), enabled: tab === 'Audit log' }).data || [];
  const INTERN_PAGE_SIZE = 10;
  const [internPage, setInternPage] = useState(1);
  const internsPageQuery = useQuery({
    queryKey: ['interns', 'page', internPage, INTERN_PAGE_SIZE],
    queryFn: () => getInternsPage({ page: internPage, pageSize: INTERN_PAGE_SIZE }),
    enabled: tab === 'Interns',
    placeholderData: (prev) => prev,
  });
  const totalInterns = internsPageQuery.data ? internsPageQuery.data.count : interns.length;
  const totalInternPages = Math.max(1, Math.ceil(totalInterns / INTERN_PAGE_SIZE));
  useEffect(() => {
    if (internPage > totalInternPages) setInternPage(totalInternPages);
  }, [internPage, totalInternPages]);
  const pagedInterns = internsPageQuery.data
    ? internsPageQuery.data.results
    : interns.slice((internPage - 1) * INTERN_PAGE_SIZE, internPage * INTERN_PAGE_SIZE);

  const openCreateModal = (kind) => {
    setFormModal({ kind, mode: 'create', target: null });
    setName('');
    setEmail('');
    setPassword('');
    setAdvisorId(isAdmin ? advisors[0]?.id || '' : user.id);
    setRotationOrder('');
    setActive(true);
    setHolDate('');
    setHolType('company');
  };

  const openEditModal = (kind, record) => {
    setFormModal({ kind, mode: 'edit', target: record });
    setName(record.name || '');
    setEmail(record.email || '');
    setPassword('');
    setAdvisorId(record.advisorId || '');
    setRotationOrder(record.rotationOrder ? String(record.rotationOrder) : '');
    setActive(record.active !== false);
  };

  const refreshPeopleQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['advisors'] }),
      queryClient.invalidateQueries({ queryKey: ['interns'] }),
      queryClient.invalidateQueries({ queryKey: ['days'] }),
      queryClient.invalidateQueries({ queryKey: ['presentations'] }),
      queryClient.invalidateQueries({ queryKey: ['analytics'] }),
      queryClient.invalidateQueries({ queryKey: ['scrum'] }),
      queryClient.invalidateQueries({ queryKey: ['attendance'] }),
    ]);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formModal || busy) return;
    setBusy(true);
    try {
      if (formModal.kind === 'advisor') {
        if (formModal.mode === 'create') {
          await createAdvisor({ name, email, password });
          showToast('Advisor added');
        } else {
          await updateAdvisor({ id: formModal.target.id, name, email, password: password || undefined, active });
          showToast('Advisor updated');
        }
        await refreshPeopleQueries();
      } else if (formModal.kind === 'intern') {
        if (formModal.mode === 'create') {
          await createIntern({
            name,
            email,
            password,
            advisorId: isAdmin ? advisorId || null : user.id,
            rotationOrder: rotationOrder || undefined,
            active,
          });
          showToast('Intern added');
        } else {
          await updateIntern({
            id: formModal.target.id,
            name,
            email,
            password: password || undefined,
            ...(isAdmin ? { advisorId: advisorId || null } : {}),
            rotationOrder: rotationOrder || undefined,
            active,
          });
          showToast('Intern updated');
        }
        await refreshPeopleQueries();
      } else if (formModal.kind === 'holiday') {
        await createHoliday({ date: holDate, name, type: holType });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['holidays'] }),
          queryClient.invalidateQueries({ queryKey: ['days'] }),
        ]);
        showToast('Holiday added');
      }
      setFormModal(null);
    } catch (err) {
      showToast(err?.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || busy) return;
    setBusy(true);
    try {
      if (deleteTarget.kind === 'advisor') {
        await deleteAdvisor(deleteTarget.record.id);
        showToast('Advisor deleted');
      } else {
        await deleteIntern(deleteTarget.record.id);
        showToast('Intern deleted');
      }
      await refreshPeopleQueries();
      setDeleteTarget(null);
    } catch (err) {
      showToast(err?.message || 'Could not delete record');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteHoliday = async (id) => {
    try {
      await deleteHoliday(id);
      await queryClient.invalidateQueries({ queryKey: ['holidays'] });
      showToast('Holiday deleted');
    } catch (err) {
      showToast(err?.message || 'Could not delete holiday');
    }
  };

  return (
    <>
      <PageHeading
        eyebrow={isAdmin ? 'ADMINISTRATION' : 'MY GROUP'}
        title={isAdmin ? 'People & settings' : 'My interns'}
        subtitle={
          isAdmin
            ? 'Manage your team, advisor queue and session rules.'
            : 'Add, edit, and manage interns in your advisor group.'
        }
        action={
          <div className="inline-actions">
            {tab === 'Interns' && (
              <button type="button" className="secondary" onClick={() => setTab('Attendance')}>
                <CheckSquare size={15} /> Mark attendance
              </button>
            )}
            {['Advisors', 'Interns', 'Holidays'].includes(tab) && (
              <button
                className="primary"
                onClick={() => openCreateModal(tab === 'Advisors' ? 'advisor' : tab === 'Interns' ? 'intern' : 'holiday')}
              >
                + Add {tab === 'Advisors' ? 'advisor' : tab === 'Interns' ? 'intern' : 'holiday'}
              </button>
            )}
          </div>
        }
      />
      <div className="tabs">
        {availableTabs.map((x) => (
          <button onClick={() => setTab(x)} className={tab === x ? 'selected' : ''} key={x}>
            {x}
          </button>
        ))}
      </div>
      <Card>
        <SectionTitle
          icon={tab === 'Advisors' || tab === 'Interns' ? Users : tab === 'Attendance' ? CheckSquare : tab === 'Holidays' ? CalendarDays : Settings}
          title={tab}
          subtitle={
            tab === 'Advisors'
              ? 'Advisor queue order and group overview'
              : tab === 'Interns'
                ? isAdmin
                  ? 'Manage all interns across advisor groups'
                  : 'Interns assigned to your advisor group'
                : tab === 'Attendance'
                  ? isAdmin
                    ? 'Mark daily attendance across all active interns'
                    : 'Mark daily attendance for interns in your advisor group'
                  : `Manage ${tab.toLowerCase()} for Bridgeon`
          }
          count={tab === 'Advisors' ? advisors.length : tab === 'Interns' ? totalInterns : undefined}
        />
        {tab === 'Advisors' && isAdmin ? (
          advisors.length ? (
            advisors.map((a, i) => (
              <div className="people-row advisor-list-row" key={a.id}>
                <div className="drag-handle">#{a.queueOrder}</div>
                <div className="avatar">
                  {a.name
                    .split(' ')
                    .map((x) => x[0])
                    .join('')}
                </div>
                <div className="people-name">
                  <b>{a.name}</b>
                  <small>{a.email}</small>
                </div>
                <Pill tone={a.active ? 'green' : 'gray'}>{a.active ? (i === 0 ? 'Active first' : 'Active') : 'Inactive'}</Pill>
                <div className="people-count">
                  <b>{a.internCount}</b>
                  <small>interns</small>
                </div>
                <div className="inline-actions">
                  <button type="button" className="secondary small-btn" onClick={() => openEditModal('advisor', a)}>
                    <Pencil size={13} /> Edit
                  </button>
                  {a.id !== user.id && (
                    <button
                      type="button"
                      className="decline-btn small-btn"
                      onClick={() => setDeleteTarget({ kind: 'advisor', record: a })}
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <Empty icon={Users} title="No advisors yet" body="Click + Add advisor to create an advisor account." />
          )
        ) : tab === 'Interns' ? (
          pagedInterns.length ? (
            <>
              <div className="intern-list">
                {pagedInterns.map((i) => (
                  <div className="people-row intern-list-row" key={i.id}>
                    <div className="avatar">
                      {i.name
                        .split(' ')
                        .map((x) => x[0])
                        .join('')}
                    </div>
                    <div className="people-name">
                      <b>{i.name}</b>
                      <small>{i.email}</small>
                    </div>
                    <span className="advisor-tag">{i.advisorName || 'Unassigned'}</span>
                    <Pill tone={i.active ? 'green' : 'gray'}>{i.active ? 'Active' : 'Inactive'}</Pill>
                    <div className="inline-actions">
                      <button type="button" className="secondary small-btn" onClick={() => openEditModal('intern', i)}>
                        <Pencil size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        className="decline-btn small-btn"
                        onClick={() => setDeleteTarget({ kind: 'intern', record: i })}
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <PaginationBar
                page={internPage}
                pageSize={INTERN_PAGE_SIZE}
                totalCount={totalInterns}
                onPageChange={setInternPage}
                isFetching={internsPageQuery.isFetching}
                label="interns"
              />
            </>
          ) : (
            <Empty icon={Users} title="No interns yet" body="Click + Add intern to add a student to your group." />
          )
        ) : tab === 'Attendance' ? (
          <AttendancePanel showToast={showToast} />
        ) : tab === 'Holidays' && isAdmin ? (
          <div className="holiday-list">
            {holidays.length ? (
              holidays.map((h) => (
                <div key={h.id}>
                  <div className="holiday-icon">
                    <CalendarDays size={17} />
                  </div>
                  <b>{h.name}</b>
                  <span>{formatDate(h.date)}</span>
                  <Pill tone="violet">{h.type}</Pill>
                  <button className="text-button" onClick={() => handleDeleteHoliday(h.id)}>
                    Delete
                  </button>
                </div>
              ))
            ) : (
              <Empty icon={CalendarDays} title="No holidays added" body="Add holidays to block sessions on off days." />
            )}
          </div>
        ) : tab === 'Settings' && isAdmin ? (
          <div className="settings-list">
            {[
              ['Extension limit', `${settings?.extensionLimit ?? 2} requests per cycle`],
              ['Notice period', `${settings?.noticePeriodHours ?? 24} hours`],
              ['Normal day template', `${settings?.normalSlotTypes?.length ?? 9} slots`],
              ['Random pick day', `${settings?.randomSlotTypes?.length ?? 6} slots`],
              [
                'Working days',
                (settings?.workingDays || [0, 1, 2, 3, 4, 5])
                  .map((d) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][d])
                  .join(', '),
              ],
            ].map((x) => (
              <div key={x[0]}>
                <b>{x[0]}</b>
                <span>{x[1]}</span>
                {x[0] === 'Working days' && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={async () => {
                      try {
                        await updateSettings({ working_days: [0, 1, 2, 3, 4, 5] });
                        await queryClient.invalidateQueries({ queryKey: ['settings'] });
                        showToast('Working days updated to Monday – Saturday');
                      } catch (err) {
                        showToast(err?.message || 'Could not update working days');
                      }
                    }}
                  >
                    Set Mon–Sat
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="audit-list">
            {auditLogs.length ? (
              auditLogs.slice(0, 20).map((ev) => (
                <div key={ev.id}>
                  <div className="audit-icon">
                    <Activity size={16} />
                  </div>
                  <span>
                    <b>
                      {ev.actorName || 'System'} · {ev.action}
                    </b>
                    <small>
                      {ev.entityType} {ev.reason ? `· ${ev.reason}` : ''}
                    </small>
                  </span>
                </div>
              ))
            ) : (
              <Empty icon={Activity} title="No audit events yet" body="Actions performed in the hub will be logged here." />
            )}
          </div>
        )}
      </Card>

      {formModal && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle
              icon={Users}
              title={`${formModal.mode === 'create' ? 'Add' : 'Edit'} ${formModal.kind}`}
              subtitle="Saved directly to the database"
            />
            <form className="pres-form" onSubmit={handleSave}>
              <label className="field-label">
                Name
                <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
              </label>
              {formModal.kind !== 'holiday' ? (
                <>
                  <label className="field-label">
                    Email
                    <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </label>
                  <label className="field-label">
                    {formModal.mode === 'edit' ? (
                      <>
                        New password <span className="optional">OPTIONAL</span>
                      </>
                    ) : (
                      'Password'
                    )}
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required={formModal.mode === 'create'}
                      placeholder={formModal.mode === 'edit' ? 'Leave blank to keep current password' : ''}
                    />
                  </label>
                  {formModal.kind === 'intern' && isAdmin && (
                    <label className="field-label">
                      Advisor
                      <select value={advisorId} onChange={(e) => setAdvisorId(e.target.value)}>
                        <option value="">Unassigned</option>
                        {advisors.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {formModal.kind === 'intern' && formModal.mode === 'edit' && (
                    <label className="field-label">
                      Rotation order
                      <input
                        type="number"
                        min={1}
                        value={rotationOrder}
                        onChange={(e) => setRotationOrder(e.target.value)}
                      />
                    </label>
                  )}
                  {formModal.mode === 'edit' && (
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                      <span>Active account</span>
                    </label>
                  )}
                </>
              ) : (
                <>
                  <label className="field-label">
                    Date
                    <input type="date" value={holDate} onChange={(e) => setHolDate(e.target.value)} required />
                  </label>
                  <label className="field-label">
                    Type
                    <select value={holType} onChange={(e) => setHolType(e.target.value)}>
                      <option value="company">Company</option>
                      <option value="national">National</option>
                      <option value="festival">Festival</option>
                    </select>
                  </label>
                </>
              )}
              <div className="scrum-modal-actions">
                <button type="button" className="secondary" onClick={() => setFormModal(null)} disabled={busy}>
                  Cancel
                </button>
                <button type="submit" className="primary" disabled={busy}>
                  {busy ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {deleteTarget && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle
              icon={Trash2}
              title={`Delete ${deleteTarget.kind}?`}
              subtitle={deleteTarget.record.name}
            />
            <p className="scrum-modal-copy">
              Are you sure you want to permanently delete <b>{deleteTarget.record.name}</b> ({deleteTarget.record.email})?
              {deleteTarget.kind === 'advisor'
                ? ' Interns currently assigned to this advisor will become unassigned.'
                : ' All personal records for this intern will be removed.'}
            </p>
            <div className="scrum-modal-actions">
              <button type="button" className="secondary" onClick={() => setDeleteTarget(null)} disabled={busy}>
                Cancel
              </button>
              <button type="button" className="decline-btn" onClick={handleConfirmDelete} disabled={busy}>
                {busy ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </Card>
        </div>
      )}
    </>
  );
}

function Analytics() {
  const { data } = useQuery({ queryKey: ['analytics'], queryFn: () => getAnalytics() });
  const summary = data?.summary || { internsInRotation: 0, presented: 0, totalSlots: 0, missedSessions: 0, fairnessScore: 100 };
  const rows = data?.participationByAdvisor || [];

  return (
    <>
      <PageHeading
        eyebrow="FAIRNESS & PARTICIPATION"
        title="A fairer rotation, at a glance."
        subtitle="See participation across teams and spot patterns early."
      />
      <div className="stats-grid">
        <Stat icon={Users} label="INTERNS IN ROTATION" value={String(summary.internsInRotation)} detail={data?.cycle?.name || 'Active cycle'} />
        <Stat icon={Check} label="PRESENTED THIS CYCLE" value={String(summary.presented)} detail={`of ${summary.totalSlots} slots`} tone="green" />
        <Stat icon={Clock3} label="MISSED SESSIONS" value={String(summary.missedSessions)} detail="Current cycle" tone="pink" />
      </div>
      <div className="analytics-grid">
        <Card>
          <SectionTitle icon={ChartNoAxesCombined} title="Participation by advisor group" subtitle="Progress in the current rotation cycle" />
          <div className="chart-list">
            {rows.length ? (
              rows.map((r) => {
                const pct = r.total ? Math.round((r.presented / r.total) * 100) : 0;
                return (
                  <div key={r.advisorId}>
                    <div>
                      <b>{r.advisorName}</b>
                      <span>
                        {r.presented} of {r.total} presented
                      </span>
                    </div>
                    <div className="progress-track">
                      <i style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })
            ) : (
              <Empty icon={ChartNoAxesCombined} title="No group data yet" body="Participation metrics will show once sessions are recorded." />
            )}
          </div>
        </Card>
        <Card>
          <SectionTitle icon={Shield} title="Rotation fairness" subtitle="Presentation balance across interns" />
          <div className="fairness-score">
            <b>
              {summary.fairnessScore}
              <span>/100</span>
            </b>
            <Pill tone="green">{summary.fairnessScore >= 80 ? 'Healthy balance' : 'Needs balance'}</Pill>
          </div>
          <p className="muted">Live fairness score computed from cycle presentation counts.</p>
        </Card>
      </div>
    </>
  );
}

function NotificationsPage({ notifications, user, showToast }) {
  const queryClient = useQueryClient();
  const visible = notifications.filter((n) => user.role !== 'INTERN' || n.recipientId === user.id);

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id, true);
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch (err) {
      showToast(err?.message || 'Could not update notification');
    }
  };

  const handleReadAll = async () => {
    try {
      await markAllNotificationsRead();
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
      showToast('All notifications marked read');
    } catch (err) {
      showToast(err?.message || 'Could not update notifications');
    }
  };

  return (
    <>
      <PageHeading
        eyebrow="YOUR UPDATES"
        title="Notifications"
        subtitle="Private updates about your sessions and requests."
        action={
          visible.some((n) => !n.read) && (
            <button className="secondary" onClick={handleReadAll}>
              Mark all read
            </button>
          )
        }
      />
      <Card>
        <SectionTitle icon={Bell} title="Recent notifications" subtitle="Only you can see these updates" count={visible.filter((n) => !n.read).length} />
        {visible.length ? (
          visible.map((n) => (
            <div className="full-notice" key={n.id} onClick={() => !n.read && handleMarkRead(n.id)} style={{ cursor: n.read ? 'default' : 'pointer' }}>
              <div className="notice-icon">
                <Bell size={17} />
              </div>
              <div>
                <b>{n.title}</b>
                <p>{n.body}</p>
              </div>
              <i className={n.read ? '' : 'unread-dot'} />
            </div>
          ))
        ) : (
          <Empty icon={Bell} title="No notifications yet" body="Updates about your sessions will show up here." />
        )}
      </Card>
    </>
  );
}

function MorningScrum({ user, interns, showToast }) {
  const queryClient = useQueryClient();
  const [weekOffset, setWeekOffset] = useState(0);
  const [confirmMode, setConfirmMode] = useState(null); // 'generate' | 'regenerate' | null
  const [generating, setGenerating] = useState(false);
  const [assigningNew, setAssigningNew] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const [teamName, setTeamName] = useState('');
  const [teamLeaderId, setTeamLeaderId] = useState('');
  const [teamMemberIds, setTeamMemberIds] = useState([]);
  const [savingTeam, setSavingTeam] = useState(false);
  const weekMeta = getWeekMeta(weekOffset);
  const canManage = hasRole(user, [ROLES.ADMIN, ROLES.ADVISOR]);
  const activeStudents = interns.filter((s) => s.active !== false);
  const { data: rawAllocation = null, isLoading } = useQuery({
    queryKey: ['scrum', weekMeta.weekKey],
    queryFn: () => getScrumAllocation(weekMeta.weekKey),
  });
  const allocation = rawAllocation && Array.isArray(rawAllocation.teams) ? rawAllocation : null;
  const myTeam = allocation?.teams?.find((t) => t.members?.some((m) => m.id === user.id)) || null;
  const displayTeams =
    user.role === ROLES.INTERN
      ? allocation?.teams?.filter((team) => team.members?.some((member) => member.id === user.id)) || []
      : allocation?.teams || [];
  const assignedIds = new Set(allocation?.teams?.flatMap((t) => t.members.map((m) => m.id)) || []);
  const unassignedInterns = allocation
    ? Array.isArray(allocation.unassignedInterns)
      ? allocation.unassignedInterns
      : activeStudents.filter((s) => !assignedIds.has(s.id))
    : [];

  const handleGenerate = async (regenerate = false) => {
    if (generating || (allocation && !regenerate)) return;
    setGenerating(true);
    try {
      const next = await generateScrumAllocation({ weekKey: weekMeta.weekKey, regenerate });
      queryClient.setQueryData(['scrum', weekMeta.weekKey], next);
      setConfirmMode(null);
      showToast(
        `${regenerate ? 'Regenerated' : 'Generated'} ${next.teams.length} advisor-grouped scrum teams for Week ${weekMeta.weekNumber}`,
      );
    } catch (err) {
      showToast(err?.message || 'Could not generate teams');
    } finally {
      setGenerating(false);
    }
  };

  const handleAssignNew = async () => {
    if (assigningNew || !allocation) return;
    setAssigningNew(true);
    try {
      const next = await assignNewInternsToScrum({ weekKey: weekMeta.weekKey });
      queryClient.setQueryData(['scrum', weekMeta.weekKey], next);
      showToast('Added unassigned interns to advisor-matched teams');
    } catch (err) {
      showToast(err?.message || 'Could not add new interns');
    } finally {
      setAssigningNew(false);
    }
  };

  const openEditTeamModal = (team) => {
    setEditingTeam(team);
    setTeamName(team.name || '');
    setTeamLeaderId(team.leaderId || team.members[0]?.id || '');
    setTeamMemberIds(team.members.map((m) => m.id));
  };

  const handleSaveTeam = async (e) => {
    e.preventDefault();
    if (!editingTeam || savingTeam) return;
    setSavingTeam(true);
    try {
      const next = await updateScrumTeam({
        teamId: editingTeam.id,
        name: teamName,
        leaderId: teamLeaderId,
        memberIds: teamMemberIds,
      });
      queryClient.setQueryData(['scrum', weekMeta.weekKey], next);
      setEditingTeam(null);
      showToast('Scrum team updated');
    } catch (err) {
      showToast(err?.message || 'Could not update scrum team');
    } finally {
      setSavingTeam(false);
    }
  };

  return (
    <div className="scrum-page">
      <PageHeading
        eyebrow="WEEKLY ADVISOR-BASED TEAMS"
        title="Morning Scrum"
        subtitle="Weekly scrum teams grouped under each advisor."
        action={
          <div className="scrum-toolbar">
            <div className="segmented">
              <button className={weekOffset === 0 ? 'on' : ''} onClick={() => setWeekOffset(0)}>
                This week
              </button>
              <button className={weekOffset === 1 ? 'on' : ''} onClick={() => setWeekOffset(1)}>
                Next week
              </button>
            </div>
            {canManage &&
              (allocation ? (
                <button className="secondary" disabled={generating} onClick={() => setConfirmMode('regenerate')}>
                  <Shuffle size={16} />
                  Regenerate Teams
                </button>
              ) : (
                <button className="primary" disabled={generating} onClick={() => setConfirmMode('generate')}>
                  <Shuffle size={16} />
                  Generate Weekly Teams
                </button>
              ))}
          </div>
        }
      />

      {canManage && allocation && unassignedInterns.length > 0 && (
        <Card style={{ marginBottom: 18 }}>
          <SectionTitle
            icon={UsersRound}
            title={`${unassignedInterns.length} new intern${unassignedInterns.length === 1 ? '' : 's'} not in Week ${weekMeta.weekNumber} teams`}
            subtitle={unassignedInterns.map((u) => `${u.name}${u.advisorName ? ` (${u.advisorName})` : ''}`).join(', ')}
            action={
              <div className="inline-actions">
                <button type="button" className="primary small-btn" disabled={assigningNew || generating} onClick={handleAssignNew}>
                  <Users size={14} /> {assigningNew ? 'Adding...' : 'Add to existing team'}
                </button>
                <button
                  type="button"
                  className="secondary small-btn"
                  disabled={assigningNew || generating}
                  onClick={() => setConfirmMode('regenerate')}
                >
                  <Shuffle size={14} /> Regenerate all teams
                </button>
              </div>
            }
          />
        </Card>
      )}

      {user.role === ROLES.INTERN && myTeam && (
        <Card className="scrum-highlight">
          <div className="scrum-highlight-copy">
            <span className="eyebrow">YOUR TEAM THIS WEEK</span>
            <h3>{myTeam.name}</h3>
            <p>
              You are grouped with {myTeam.members.length - 1} teammates for {weekMeta.dateRange}.
            </p>
          </div>
        </Card>
      )}

      {isLoading ? (
        <Card>
          <Empty icon={UsersRound} title="Loading teams" body="Fetching this week's Morning Scrum allocation..." />
        </Card>
      ) : allocation && user.role === ROLES.INTERN && displayTeams.length === 0 ? (
        <Card>
          <Empty icon={UsersRound} title="You haven't been assigned to a scrum team yet." body="Your team will appear here once you are assigned." />
        </Card>
      ) : allocation ? (
        <div className="scrum-grid">
          {displayTeams.map((team) => {
            const isMine = team.members.some((m) => m.id === user.id);
            const visibleMembers =
              user.role === ROLES.INTERN
                ? team.members.filter((member) => member.id !== team.leaderId)
                : team.members;
            return (
              <Card key={team.id} className={`scrum-team-card ${isMine ? 'mine' : ''}`}>
                <div className="scrum-team-head">
                  <div className="scrum-team-title">
                    <h3>{team.name}</h3>
                    {team.advisorName && <span className="advisor-tag">{team.advisorName}</span>}
                    {isMine && <span className="you-tag">YOUR TEAM</span>}
                  </div>
                  <div className="inline-actions" style={{ alignItems: 'center' }}>
                    <Pill tone="blue">
                      {team.members.length} {team.members.length === 1 ? 'member' : 'members'}
                    </Pill>
                    {canManage && (
                      user.role === ROLES.ADMIN ||
                      team.advisorId === user.id ||
                      team.members.some((m) => m.advisorId === user.id)
                    ) && (
                      <button type="button" className="secondary small-btn" onClick={() => openEditTeamModal(team)}>
                        <Pencil size={12} /> Edit
                      </button>
                    )}
                  </div>
                </div>
                <div className="scrum-leader-banner">
                  <span className="scrum-crown">
                    <Crown size={15} />
                  </span>
                  <div>
                    <small>SCRUM LEADER</small>
                    <b>{team.leaderName}</b>
                  </div>
                </div>
                <div className="scrum-members">
                  {visibleMembers.map((member) => {
                    const isLeader = member.id === team.leaderId;
                    const isCurrent = member.id === user.id;
                    return (
                      <div key={member.id} className={`scrum-member-row ${isLeader ? 'leader' : ''}`}>
                        <span className="avatar small-avatar">
                          {member.name
                            .split(' ')
                            .map((v) => v[0])
                            .join('')}
                        </span>
                        <span className="scrum-member-name">
                          {member.name}
                          {isCurrent && <span className="you-tag">YOU</span>}
                        </span>
                        {isLeader && user.role !== ROLES.INTERN && (
                          <span className="leader-badge">
                            <Crown size={13} /> Leader
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <Empty
            icon={UsersRound}
            title={`No teams generated for Week ${weekMeta.weekNumber}`}
            body={
              canManage
                ? 'Click "Generate Weekly Teams" to randomly divide all active students into weekly teams.'
                : 'Your advisor or administrator has not generated teams for this week yet.'
            }
          />
        </Card>
      )}

      {confirmMode && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle
              icon={Shuffle}
              title={confirmMode === 'regenerate' ? 'Regenerate All Weekly Teams?' : 'Generate Weekly Teams?'}
              subtitle={`Week ${weekMeta.weekNumber} · ${weekMeta.dateRange}`}
            />
            <p className="scrum-modal-copy">
              {confirmMode === 'regenerate' ? (
                <>
                  This will replace existing teams for Week {weekMeta.weekNumber} and divide all <b>{activeStudents.length} active students</b>{' '}
                  into balanced teams grouped strictly under their advisor.
                </>
              ) : (
                <>
                  This will divide all <b>{activeStudents.length} active students</b> into balanced weekly teams grouped strictly under their
                  advisor, and automatically assign one Scrum Leader per team.
                </>
              )}
            </p>
            <div className="scrum-modal-actions">
              <button className="secondary" onClick={() => setConfirmMode(null)} disabled={generating}>
                Cancel
              </button>
              <button className="primary" onClick={() => handleGenerate(confirmMode === 'regenerate')} disabled={generating}>
                <Check size={16} />
                {generating ? 'Generating...' : confirmMode === 'regenerate' ? 'Confirm & Regenerate' : 'Confirm & Generate'}
              </button>
            </div>
          </Card>
        </div>
      )}

      {editingTeam && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal" style={{ maxWidth: 560 }}>
            <SectionTitle
              icon={Pencil}
              title={`Edit ${editingTeam.name}`}
              subtitle={editingTeam.advisorName ? `Advisor: ${editingTeam.advisorName}` : 'Update team name, leader, or members'}
            />
            <form className="pres-form" onSubmit={handleSaveTeam}>
              <label className="field-label">
                Team name
                <input type="text" value={teamName} onChange={(e) => setTeamName(e.target.value)} required />
              </label>
              <label className="field-label">
                Scrum leader
                <select value={teamLeaderId} onChange={(e) => setTeamLeaderId(e.target.value)} required>
                  {activeStudents
                    .filter((s) => teamMemberIds.includes(s.id))
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </label>
              <div className="field-label">
                <span>Members ({teamMemberIds.length})</span>
                <div style={{ maxHeight: 210, overflowY: 'auto', display: 'grid', gap: 6, marginTop: 6 }}>
                  {activeStudents
                    .filter((s) => !editingTeam.advisorId || s.advisorId === editingTeam.advisorId)
                    .map((s) => {
                      const checked = teamMemberIds.includes(s.id);
                      return (
                        <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const nextIds = e.target.checked
                                ? [...new Set([...teamMemberIds, s.id])]
                                : teamMemberIds.filter((id) => id !== s.id);
                              setTeamMemberIds(nextIds);
                              if (!nextIds.includes(teamLeaderId)) {
                                setTeamLeaderId(nextIds[0] || '');
                              }
                            }}
                          />
                          <span>{s.name}</span>
                        </label>
                      );
                    })}
                </div>
              </div>
              <div className="scrum-modal-actions">
                <button type="button" className="secondary" onClick={() => setEditingTeam(null)} disabled={savingTeam}>
                  Cancel
                </button>
                <button type="submit" className="primary" disabled={savingTeam || teamMemberIds.length === 0 || !teamLeaderId}>
                  <Check size={15} /> {savingTeam ? 'Saving...' : 'Save team'}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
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

  const syncList = (next) => {
    queryClient.setQueryData(['presentations'], next);
    queryClient.invalidateQueries({ queryKey: ['requeue'] });
  };

  if (!canManage) {
    const myRecord = presentations.find((p) => p.internId === user.id);
    const stages = [PRESENTATION_STAGES.INTERNAL, PRESENTATION_STAGES.MOCK, PRESENTATION_STAGES.TECHSPARK];
    const currentIdx = myRecord ? stages.indexOf(myRecord.stage) : -1;
    return (
      <div className="pres-page">
        <PageHeading eyebrow="TECHSPARK SELECTION PIPELINE" title="Presentation" subtitle="Track your presentation stage, schedule, and advisor feedback." />
        {isLoading ? (
          <Card>
            <Empty icon={Presentation} title="Loading presentation status" body="Fetching your presentation details..." />
          </Card>
        ) : !myRecord ? (
          <Card>
            <Empty
              icon={Presentation}
              title="Not in presentation pipeline yet"
              body="You have not been added to the presentation list. Your advisor will add you when your turn is scheduled."
            />
          </Card>
        ) : (
          <>
            <Card className="pres-stepper-card">
              <div className="pres-stepper">
                {stages.map((stage, idx) => {
                  const done = myRecord.status === PRESENTATION_STATUSES.COMPLETED || idx < currentIdx;
                  const active = myRecord.status !== PRESENTATION_STATUSES.COMPLETED && idx === currentIdx;
                  return (
                    <div key={stage} className={`pres-step ${done ? 'done' : ''} ${active ? 'active' : ''}`}>
                      <div className="pres-step-dot">{done ? <Check size={14} /> : idx + 1}</div>
                      <div>
                        <small>STAGE {idx + 1}</small>
                        <b>{stage}</b>
                      </div>
                    </div>
                  );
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
                  <div>
                    <span>UPCOMING DATE</span>
                    <b>{myRecord.scheduledDate ? formatDate(myRecord.scheduledDate) : 'To be scheduled'}</b>
                  </div>
                  <div>
                    <span>RETAKE DATE</span>
                    <b>{myRecord.retakeDate ? formatDate(myRecord.retakeDate) : '—'}</b>
                  </div>
                  <div>
                    <span>ADVISOR</span>
                    <b>{myRecord.advisorName || 'Bridgeon Advisor'}</b>
                  </div>
                  <div>
                    <span>NEXT STEP</span>
                    <b>
                      {myRecord.status === PRESENTATION_STATUSES.COMPLETED
                        ? 'All stages completed'
                        : myRecord.stage === PRESENTATION_STAGES.INTERNAL
                          ? 'Mock Presentation'
                          : myRecord.stage === PRESENTATION_STAGES.MOCK
                            ? 'Wednesday TechSpark'
                            : 'Final TechSpark Session'}
                    </b>
                  </div>
                </div>
                {myRecord.feedback && (
                  <div className="pres-feedback-box">
                    <small>ADVISOR FEEDBACK</small>
                    <p>{myRecord.feedback}</p>
                  </div>
                )}
              </Card>
              <Card>
                <SectionTitle icon={ClipboardList} title="Evaluation history" subtitle="Previous reviews and feedback" count={myRecord.history.length} />
                {myRecord.history.length ? (
                  <div className="pres-history-list">
                    {myRecord.history.map((h) => (
                      <div key={h.id} className="pres-history-item">
                        <div className="pres-history-head">
                          <b>{h.stage}</b>
                          <Pill tone={statusTone(h.result)}>{h.result}</Pill>
                        </div>
                        <p>{h.feedback || 'No additional feedback.'}</p>
                        <small>
                          Evaluated by {h.evaluatedBy}
                          {h.scheduledDate ? ` · ${formatDate(h.scheduledDate)}` : ''}
                        </small>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty icon={ClipboardList} title="No evaluations yet" body="Your evaluation results and advisor notes will appear here." />
                )}
              </Card>
            </div>
          </>
        )}
      </div>
    );
  }

  const availableInterns = interns.filter((i) => i.active !== false && !presentations.some((p) => p.internId === i.id));
  const thisWeek = getWeekMeta(0);
  const nextWeek = getWeekMeta(1);

  const stageTheme = activeStage === PRESENTATION_STAGES.MOCK ? 'purple' : activeStage === PRESENTATION_STAGES.TECHSPARK ? 'teal' : 'blue';
  const stageRecords = presentations.filter((p) => p.stage === activeStage);
  const filtered = stageRecords.filter((p) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || p.internName.toLowerCase().includes(q) || p.internEmail.toLowerCase().includes(q) || (p.topic || '').toLowerCase().includes(q);
    const matchesStatus = statusFilter === 'ALL' || p.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const stageCounts = {
    [PRESENTATION_STAGES.INTERNAL]: presentations.filter((p) => p.stage === PRESENTATION_STAGES.INTERNAL).length,
    [PRESENTATION_STAGES.MOCK]: presentations.filter((p) => p.stage === PRESENTATION_STAGES.MOCK).length,
    [PRESENTATION_STAGES.TECHSPARK]: presentations.filter((p) => p.stage === PRESENTATION_STAGES.TECHSPARK).length,
  };

  const totalStage = stageRecords.length;
  const scheduledStage = stageRecords.filter(
    (p) => p.status === PRESENTATION_STATUSES.SCHEDULED || p.status === PRESENTATION_STATUSES.RETAKE_SCHEDULED,
  ).length;
  const pendingEvalStage = stageRecords.filter(
    (p) => p.status === PRESENTATION_STATUSES.NOT_STARTED || p.status === PRESENTATION_STATUSES.SCHEDULED,
  ).length;
  const needsImprovementStage = stageRecords.filter(
    (p) => p.status === PRESENTATION_STATUSES.NEEDS_IMPROVEMENT || p.status === PRESENTATION_STATUSES.RETAKE_SCHEDULED,
  ).length;
  const readyTechSpark = stageRecords.filter((p) => p.status === PRESENTATION_STATUSES.READY_FOR_TECHSPARK).length;
  const scheduledTechSpark = stageRecords.filter((p) => p.status === PRESENTATION_STATUSES.SCHEDULED).length;
  const completedTechSpark = stageRecords.filter((p) => p.status === PRESENTATION_STATUSES.COMPLETED).length;
  const readyToScheduleTechSpark = stageRecords.find((p) => p.status === PRESENTATION_STATUSES.READY_FOR_TECHSPARK);

  const summaryCards =
    activeStage === PRESENTATION_STAGES.TECHSPARK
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

  const stageMeta =
    activeStage === PRESENTATION_STAGES.INTERNAL
      ? { title: 'Internal Presentation', subtitle: 'Evaluate interns on their first presentation.', dateCol: 'Scheduled Date' }
      : activeStage === PRESENTATION_STAGES.MOCK
        ? { title: 'Mock Presentation', subtitle: 'Evaluate interns who passed Internal Presentation.', dateCol: 'Mock Date' }
        : { title: 'TechSpark', subtitle: `Upcoming Wednesday session: ${wednesdays[0]?.label || 'Every Wednesday'}`, dateCol: 'Session Date' };

  const stageStatusOptions =
    activeStage === PRESENTATION_STAGES.INTERNAL
      ? [
          PRESENTATION_STATUSES.NOT_STARTED,
          PRESENTATION_STATUSES.SCHEDULED,
          PRESENTATION_STATUSES.NEEDS_IMPROVEMENT,
          PRESENTATION_STATUSES.RETAKE_SCHEDULED,
        ]
      : activeStage === PRESENTATION_STAGES.MOCK
        ? [
            PRESENTATION_STATUSES.NOT_STARTED,
            PRESENTATION_STATUSES.SCHEDULED,
            PRESENTATION_STATUSES.NEEDS_IMPROVEMENT,
            PRESENTATION_STATUSES.RETAKE_SCHEDULED,
            PRESENTATION_STATUSES.READY_FOR_TECHSPARK,
          ]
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
        const next = await evaluatePresentation({
          id: confirmAction.record.id,
          result: PRESENTATION_STATUSES.COMPLETED,
          feedback: confirmAction.record.feedback || 'Successfully completed TechSpark session.',
          user,
        });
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

  return (
    <div className={`pres-adv-page theme-${stageTheme}`}>
      <div className="pres-adv-header">
        <div>
          <h1>Presentation</h1>
          <p>Manage the complete presentation journey for Bridgeon interns.</p>
        </div>
        <select className="pres-week-select" value={weekFilter} onChange={(e) => setWeekFilter(e.target.value)} aria-label="Select week">
          <option value="ALL">All weeks</option>
          <option value={thisWeek.weekKey}>
            Week {thisWeek.weekNumber} · {thisWeek.dateRange}
          </option>
          <option value={nextWeek.weekKey}>
            Week {nextWeek.weekNumber} · {nextWeek.dateRange}
          </option>
        </select>
      </div>

      <div className="pres-stage-tabs" role="tablist">
        {[
          { key: PRESENTATION_STAGES.INTERNAL, label: 'Internal Presentation', tone: 'blue' },
          { key: PRESENTATION_STAGES.MOCK, label: 'Mock Presentation', tone: 'purple' },
          { key: PRESENTATION_STAGES.TECHSPARK, label: 'TechSpark', tone: 'teal' },
        ].map((tab) => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeStage === tab.key}
            className={`pres-stage-tab tab-${tab.tone} ${activeStage === tab.key ? 'active' : ''}`}
            onClick={() => {
              setActiveStage(tab.key);
              setStatusFilter('ALL');
              setSearch('');
            }}
          >
            <span>{tab.label}</span>
            <span className="pres-tab-count">{stageCounts[tab.key]}</span>
          </button>
        ))}
      </div>

      <div className="pres-stage-panel">
        <div className="pres-section-head">
          <div>
            <h2>{stageMeta.title}</h2>
            <p>{stageMeta.subtitle}</p>
          </div>
          {activeStage === PRESENTATION_STAGES.INTERNAL && (
            <button
              className="pres-accent-btn"
              onClick={() => {
                setSelectedInternId(availableInterns[0]?.id || '');
                setAddOpen(true);
              }}
              disabled={availableInterns.length === 0}
            >
              + Add Intern
            </button>
          )}
          {activeStage === PRESENTATION_STAGES.TECHSPARK && (
            <button
              className="pres-accent-btn"
              onClick={() => readyToScheduleTechSpark && openScheduleModal(readyToScheduleTechSpark, false)}
              disabled={!readyToScheduleTechSpark}
            >
              <CalendarDays size={15} /> Schedule Interns
            </button>
          )}
        </div>

        <div className={`pres-kpi-row cols-${summaryCards.length}`}>
          {summaryCards.map((item) => (
            <div key={item.label} className="pres-kpi-card">
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>

        <div className="pres-toolbar">
          <div className="pres-search">
            <Search size={15} />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search interns..." />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
            <option value="ALL">All statuses</option>
            {stageStatusOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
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
              {filtered.length ? (
                filtered.map((record) => {
                  const isCompleted = record.status === PRESENTATION_STATUSES.COMPLETED;
                  const needsRetake =
                    record.status === PRESENTATION_STATUSES.NEEDS_IMPROVEMENT || record.status === PRESENTATION_STATUSES.RETAKE_SCHEDULED;
                  const displayDate = record.retakeDate
                    ? formatDate(record.retakeDate)
                    : record.scheduledDate
                      ? formatDate(record.scheduledDate)
                      : '—';
                  return (
                    <tr key={record.id}>
                      <td>
                        <div className="pres-intern-cell">
                          <span className="avatar small-avatar">
                            {record.internName
                              .split(' ')
                              .map((v) => v[0])
                              .join('')}
                          </span>
                          <div>
                            <b>{record.internName}</b>
                            <small>{record.internEmail}</small>
                          </div>
                        </div>
                      </td>
                      <td className="pres-topic-cell">{record.topic || 'Technical Presentation'}</td>
                      <td>{displayDate}</td>
                      <td>
                        <Pill tone={statusTone(record.status)}>{record.status}</Pill>
                      </td>
                      <td>
                        <div className="pres-row-actions">
                          <button className="pres-link-btn" onClick={() => setViewTarget(record)}>
                            View
                          </button>
                          {!isCompleted && activeStage !== PRESENTATION_STAGES.TECHSPARK && (
                            <>
                              <button className="pres-link-btn accent" onClick={() => openEvalModal(record)}>
                                Evaluate
                              </button>
                              {needsRetake ? (
                                <button className="pres-link-btn" onClick={() => openScheduleModal(record, true)}>
                                  Schedule Retake
                                </button>
                              ) : (
                                !record.scheduledDate && (
                                  <button className="pres-link-btn" onClick={() => openScheduleModal(record, false)}>
                                    Schedule
                                  </button>
                                )
                              )}
                            </>
                          )}
                          {!isCompleted && activeStage === PRESENTATION_STAGES.TECHSPARK && (
                            <>
                              <button className="pres-link-btn" onClick={() => openScheduleModal(record, false)}>
                                {record.scheduledDate ? 'Reschedule' : 'Schedule'}
                              </button>
                              <button className="pres-link-btn accent" onClick={() => setConfirmAction({ type: 'complete', record })}>
                                Mark Completed
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="5" className="pres-table-empty">
                    No interns in {stageMeta.title} match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {viewTarget && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle icon={Presentation} title={viewTarget.internName} subtitle={`${viewTarget.stage} · ${viewTarget.status}`} />
            <div className="pres-view-details">
              <div>
                <span>Topic</span>
                <b>{viewTarget.topic || 'Technical Presentation'}</b>
              </div>
              <div>
                <span>Scheduled Date</span>
                <b>{viewTarget.scheduledDate ? formatDate(viewTarget.scheduledDate) : 'Not scheduled'}</b>
              </div>
              {viewTarget.retakeDate && (
                <div>
                  <span>Retake Date</span>
                  <b>{formatDate(viewTarget.retakeDate)}</b>
                </div>
              )}
              <div>
                <span>Advisor</span>
                <b>{viewTarget.advisorName || 'Advisor'}</b>
              </div>
            </div>
            {viewTarget.feedback && (
              <div className="pres-feedback-box">
                <small>LATEST FEEDBACK</small>
                <p>{viewTarget.feedback}</p>
              </div>
            )}
            {viewTarget.history.length > 0 && (
              <div className="pres-view-history">
                <small>EVALUATION HISTORY</small>
                {viewTarget.history.map((h) => (
                  <div key={h.id} className="pres-history-item">
                    <div className="pres-history-head">
                      <b>{h.stage}</b>
                      <Pill tone={statusTone(h.result)}>{h.result}</Pill>
                    </div>
                    <p>{h.feedback || 'No feedback recorded.'}</p>
                  </div>
                ))}
              </div>
            )}
            <div className="scrum-modal-actions">
              <button className="decline-btn" onClick={() => setConfirmAction({ type: 'remove', record: viewTarget })}>
                Remove
              </button>
              <button className="secondary" onClick={() => setViewTarget(null)}>
                Close
              </button>
            </div>
          </Card>
        </div>
      )}

      {addOpen && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle icon={Users} title="Add intern to pipeline" subtitle="Starts in Stage 1: Internal Presentation" />
            <form className="pres-form" onSubmit={handleAddIntern}>
              <label className="field-label">
                Select intern
                <select value={selectedInternId} onChange={(e) => setSelectedInternId(e.target.value)} required>
                  {availableInterns.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.email})
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Presentation topic <span className="optional">OPTIONAL</span>
                <input type="text" value={addTopic} onChange={(e) => setAddTopic(e.target.value)} placeholder="e.g. REST API Architecture" />
              </label>
              <label className="field-label">
                Internal presentation date <span className="optional">OPTIONAL</span>
                <input type="date" value={addDate} onChange={(e) => setAddDate(e.target.value)} />
              </label>
              <div className="scrum-modal-actions">
                <button type="button" className="secondary" onClick={() => setAddOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary" disabled={!selectedInternId || busy}>
                  Add to Pipeline
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {scheduleTarget && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle
              icon={CalendarDays}
              title={scheduleTarget.isRetake ? 'Schedule retake' : 'Schedule presentation'}
              subtitle={`${scheduleTarget.record.internName} · ${scheduleTarget.record.stage}`}
            />
            <form className="pres-form" onSubmit={handleSchedule}>
              {scheduleTarget.record.stage === PRESENTATION_STAGES.TECHSPARK ? (
                <label className="field-label">
                  Select Wednesday TechSpark date
                  <select value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} required>
                    {wednesdays.map((w) => (
                      <option key={w.key} value={w.key}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="field-label">
                  {scheduleTarget.isRetake ? 'Retake date' : 'Presentation date'}
                  <input type="date" value={scheduleDate} onChange={(e) => setScheduleDate(e.target.value)} required />
                </label>
              )}
              <div className="scrum-modal-actions">
                <button type="button" className="secondary" onClick={() => setScheduleTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="primary" disabled={!scheduleDate || busy}>
                  Save Schedule
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {evalTarget && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
          <Card className="scrum-modal">
            <SectionTitle icon={ClipboardList} title={`Evaluate ${evalTarget.internName}`} subtitle={`Current stage: ${evalTarget.stage}`} />
            <form className="pres-form" onSubmit={handleEvaluate}>
              <label className="field-label">
                Evaluation result
                <select
                  value={evalResult}
                  onChange={(e) => {
                    setEvalResult(e.target.value);
                    setEvalNextDate('');
                  }}
                  required
                >
                  {allowedResultsForStage(evalTarget.stage).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field-label">
                Advisor feedback
                <textarea
                  rows="3"
                  value={evalFeedback}
                  onChange={(e) => setEvalFeedback(e.target.value)}
                  placeholder="Share strengths, areas to improve, and next steps..."
                />
              </label>
              {evalResult === PRESENTATION_STATUSES.READY_FOR_TECHSPARK ? (
                <label className="field-label">
                  Schedule Wednesday TechSpark <span className="optional">OPTIONAL</span>
                  <select value={evalNextDate} onChange={(e) => setEvalNextDate(e.target.value)}>
                    <option value="">Leave unscheduled (Ready for TechSpark)</option>
                    {wednesdays.map((w) => (
                      <option key={w.key} value={w.key}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="field-label">
                  {evalResult === PRESENTATION_STATUSES.NEEDS_IMPROVEMENT ? 'Schedule retake date' : 'Schedule next stage date'}{' '}
                  <span className="optional">OPTIONAL</span>
                  <input type="date" value={evalNextDate} onChange={(e) => setEvalNextDate(e.target.value)} />
                </label>
              )}
              <div className="scrum-modal-actions">
                <button type="button" className="secondary" onClick={() => setEvalTarget(null)}>
                  Cancel
                </button>
                <button type="submit" className="primary" disabled={!evalResult || busy}>
                  Save Evaluation
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {confirmAction && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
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
              <button className="secondary" onClick={() => setConfirmAction(null)} disabled={busy}>
                Cancel
              </button>
              <button className="primary" onClick={handleConfirmAction} disabled={busy}>
                {busy ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function AttendancePanel({ initialDate, lockDate = false, showToast, onSaved, onCancel }) {
  const queryClient = useQueryClient();
  const [attDate, setAttDate] = useState(() => initialDate || dateKey(new Date()));
  const [presentIds, setPresentIds] = useState([]);
  const [saving, setSaving] = useState(false);

  const activeAttDate = lockDate ? initialDate || dateKey(new Date()) : attDate;

  const { data, isLoading } = useQuery({
    queryKey: ['attendance', activeAttDate],
    queryFn: () => getDailyAttendance(activeAttDate),
  });

  const rows = data?.attendance || [];

  useEffect(() => {
    if (data?.attendance) {
      setPresentIds(data.attendance.filter((r) => r.present).map((r) => r.internId));
    }
  }, [data]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await updateDailyAttendance({ date: activeAttDate, presentIds });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['attendance'] }),
        queryClient.invalidateQueries({ queryKey: ['requeue'] }),
        queryClient.invalidateQueries({ queryKey: ['picker'] }),
      ]);
      showToast(`Attendance saved for ${formatDate(activeAttDate)}`);
      if (onSaved) await onSaved();
      if (onCancel) onCancel();
    } catch (err) {
      showToast(err?.message || 'Could not update attendance');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="pres-form" onSubmit={handleSave}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        {lockDate ? (
          <Pill tone="blue">{formatDate(activeAttDate)} · Today</Pill>
        ) : (
          <label className="field-label" style={{ minWidth: 180 }}>
            Date
            <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} required />
          </label>
        )}
        <div className="inline-actions" style={{ alignItems: 'center' }}>
          <Pill tone="green">
            {presentIds.length}/{rows.length} present
          </Pill>
          <button
            type="button"
            className="secondary small-btn"
            disabled={rows.length === 0}
            onClick={() => setPresentIds(rows.map((r) => r.internId))}
          >
            Select all
          </button>
          <button
            type="button"
            className="secondary small-btn"
            disabled={presentIds.length === 0}
            onClick={() => setPresentIds([])}
          >
            Clear
          </button>
        </div>
      </div>

      {isLoading ? (
        <p className="muted">Loading attendance...</p>
      ) : rows.length === 0 ? (
        <Empty icon={Users} title="No active interns found" body="Add active interns first to mark attendance." />
      ) : (
        <div style={{ maxHeight: 320, overflowY: 'auto', display: 'grid', gap: 8 }}>
          {rows.map((row) => {
            const checked = presentIds.includes(row.internId);
            return (
              <label key={row.internId} className="people-row" style={{ cursor: 'pointer', padding: '10px 12px' }}>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) =>
                    setPresentIds((prev) =>
                      e.target.checked ? [...new Set([...prev, row.internId])] : prev.filter((id) => id !== row.internId),
                    )
                  }
                />
                <div className="people-name">
                  <b>{row.internName}</b>
                  <small>{row.internEmail}</small>
                </div>
                {row.advisorName && <span className="advisor-tag">{row.advisorName}</span>}
                <Pill tone={checked ? 'green' : 'gray'}>{checked ? 'Present' : 'Absent'}</Pill>
              </label>
            );
          })}
        </div>
      )}

      <div className="scrum-modal-actions">
        {onCancel && (
          <button type="button" className="secondary" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        )}
        <button type="submit" className="primary" disabled={saving || rows.length === 0}>
          <CheckSquare size={15} /> {saving ? 'Saving...' : 'Save attendance'}
        </button>
      </div>
    </form>
  );
}

function AttendanceModal({ open, onClose, initialDate, lockDate = false, showToast, onSaved }) {
  if (!open) return null;
  return (
    <div className="scrum-modal-backdrop" role="dialog" aria-modal="true">
      <Card className="scrum-modal" style={{ maxWidth: 640 }}>
        <SectionTitle
          icon={CheckSquare}
          title="Set present interns"
          subtitle="Marked present interns are also available as fallback when no postponed students exist"
        />
        <AttendancePanel initialDate={initialDate} lockDate={lockDate} showToast={showToast} onSaved={onSaved} onCancel={onClose} />
      </Card>
    </div>
  );
}

function PaginationBar({ page, pageSize, totalCount, onPageChange, isFetching, label = 'items' }) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  if (totalCount === 0 || totalPages <= 1) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalCount);
  return (
    <div className="pagination-bar" role="navigation" aria-label={`${label} pagination`}>
      <span className="pagination-info">
        Showing {start}–{end} of {totalCount} {label}
      </span>
      <div className="pagination-controls">
        <button
          type="button"
          className="secondary small-btn"
          disabled={page <= 1 || isFetching}
          onClick={() => onPageChange((p) => Math.max(1, p - 1))}
        >
          <ChevronLeft size={14} /> Previous
        </button>
        <span className="pagination-status">
          Page {page} of {totalPages}
        </span>
        <button
          type="button"
          className="secondary small-btn"
          disabled={page >= totalPages || isFetching}
          onClick={() => onPageChange((p) => Math.min(totalPages, p + 1))}
        >
          Next <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

function PageHeading({ eyebrow, title, subtitle, action }) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
function formatDate(key) {
  if (!key) return 'Date to be confirmed';
  return new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' }).format(localDate(key));
}
function monthShort(key) {
  return key ? new Intl.DateTimeFormat('en', { month: 'short' }).format(localDate(key)).toUpperCase() : 'DEC';
}
