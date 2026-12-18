import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Award,
  CalendarDays,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { createHabit, deleteHabit, getHabits, toggleHabitDate, updateHabit } from '../api';
import {
  buildAreaChartPaths,
  computeHabitStats,
  computeMonthlySummary,
  formatMonthLabel,
  getDailyCompletionSeries,
  getMonthDays,
  getMonthKey,
  getTodayKey,
  MAX_HABITS_PER_MONTH,
  MONTH_NAMES,
} from '../lib/habits';

export default function MyHabits({ user, showToast }) {
  const queryClient = useQueryClient();
  const todayKey = getTodayKey();
  const todayDate = new Date();
  const currentYear = todayDate.getFullYear();
  const currentMonth = todayDate.getMonth() + 1;
  const todayMonthKey = getMonthKey(currentYear, currentMonth);

  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);

  const [formOpen, setFormOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState(null);
  const [habitName, setHabitName] = useState('');
  const [habitDescription, setHabitDescription] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [hoveredDay, setHoveredDay] = useState(null);
  const [busy, setBusy] = useState(false);

  const monthKey = getMonthKey(selectedYear, selectedMonth);
  const monthLabel = formatMonthLabel(selectedYear, selectedMonth);
  const isViewingCurrentMonth = monthKey === todayMonthKey;

  const { data: habits = [], isLoading } = useQuery({
    queryKey: ['habits', user.id, monthKey],
    queryFn: () => getHabits({ user, monthKey }),
  });

  const days = useMemo(
    () => getMonthDays(selectedYear, selectedMonth, todayKey),
    [selectedYear, selectedMonth, todayKey],
  );

  const summary = useMemo(
    () => computeMonthlySummary(habits, selectedYear, selectedMonth, todayKey),
    [habits, selectedYear, selectedMonth, todayKey],
  );

  const dailySeries = useMemo(
    () => getDailyCompletionSeries(habits, selectedYear, selectedMonth, todayKey),
    [habits, selectedYear, selectedMonth, todayKey],
  );

  const areaChart = useMemo(() => buildAreaChartPaths(dailySeries), [dailySeries]);

  const activeDayPoint = useMemo(() => {
    if (hoveredDay) return hoveredDay;
    const eligiblePoints = dailySeries.filter((p) => !p.isFuture);
    return eligiblePoints[eligiblePoints.length - 1] || null;
  }, [hoveredDay, dailySeries]);

  const yearOptions = useMemo(() => {
    const years = new Set([currentYear - 2, currentYear - 1, currentYear, currentYear + 1, selectedYear]);
    return Array.from(years).sort((a, b) => a - b);
  }, [currentYear, selectedYear]);

  const limitReached = habits.length >= MAX_HABITS_PER_MONTH;

  const shiftMonth = (delta) => {
    const shifted = new Date(selectedYear, selectedMonth - 1 + delta, 1);
    setSelectedYear(shifted.getFullYear());
    setSelectedMonth(shifted.getMonth() + 1);
  };

  const jumpToCurrentMonth = () => {
    setSelectedYear(currentYear);
    setSelectedMonth(currentMonth);
  };

  const openAddModal = () => {
    if (limitReached) return;
    setEditingHabit(null);
    setHabitName('');
    setHabitDescription('');
    setFormOpen(true);
  };

  const openEditModal = (habit) => {
    setEditingHabit(habit);
    setHabitName(habit.name);
    setHabitDescription(habit.description || '');
    setFormOpen(true);
  };

  const syncHabitsCache = (nextList) => {
    queryClient.setQueryData(['habits', user.id, monthKey], nextList);
  };

  const handleSaveHabit = async (e) => {
    e.preventDefault();
    if (!habitName.trim() || busy) return;
    setBusy(true);
    try {
      if (editingHabit) {
        const next = await updateHabit({
          user,
          id: editingHabit.id,
          monthKey,
          name: habitName,
          description: habitDescription,
        });
        syncHabitsCache(next);
        showToast('Habit updated');
      } else {
        const next = await createHabit({
          user,
          monthKey,
          name: habitName,
          description: habitDescription,
        });
        syncHabitsCache(next);
        showToast('Habit added');
      }
      setFormOpen(false);
      setEditingHabit(null);
      setHabitName('');
      setHabitDescription('');
    } catch (err) {
      showToast(err?.message || 'Could not save habit');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteHabit = async () => {
    if (!deleteTarget || busy) return;
    setBusy(true);
    try {
      const next = await deleteHabit({ user, id: deleteTarget.id, monthKey });
      syncHabitsCache(next);
      setDeleteTarget(null);
      showToast('Habit deleted');
    } catch (err) {
      showToast(err?.message || 'Could not delete habit');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleDate = async (habit, day) => {
    if (day.isFuture) return;
    const previous = habits;
    const alreadyDone = (habit.completedDates || []).includes(day.dateKey);
    const optimistic = habits.map((h) => {
      if (h.id !== habit.id) return h;
      const completedDates = alreadyDone
        ? h.completedDates.filter((d) => d !== day.dateKey)
        : [...(h.completedDates || []), day.dateKey].sort();
      return { ...h, completedDates };
    });
    syncHabitsCache(optimistic);

    try {
      const next = await toggleHabitDate({ user, id: habit.id, dateKey: day.dateKey });
      syncHabitsCache(next);
    } catch (err) {
      syncHabitsCache(previous);
      showToast(err?.message || 'Could not update habit check-in');
    }
  };

  return (
    <div className="habits-page">
      <div className="habits-header">
        <div>
          <p className="eyebrow">PERSONAL CONSISTENCY</p>
          <h1>My Habits</h1>
          <p className="habits-subtitle">Build consistency, one day at a time.</p>
        </div>
        <div className="habits-toolbar">
          <div className="habits-period-picker" role="group" aria-label="Select month and year">
            <button
              type="button"
              className="habits-nav-btn"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              title="Previous month"
            >
              <ChevronLeft size={16} />
            </button>
            <select
              aria-label="Select month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
            >
              {MONTH_NAMES.map((name, index) => (
                <option key={name} value={index + 1}>
                  {name}
                </option>
              ))}
            </select>
            <select
              aria-label="Select year"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="habits-nav-btn"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              title="Next month"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          {!isViewingCurrentMonth && (
            <button type="button" className="secondary" onClick={jumpToCurrentMonth}>
              Current month
            </button>
          )}
          <button
            type="button"
            className="primary"
            onClick={openAddModal}
            disabled={limitReached || isLoading}
          >
            <Plus size={16} /> Add Habit
          </button>
        </div>
      </div>

      {limitReached && (
        <div className="habits-limit-banner" role="status">
          <AlertCircle size={17} />
          <span>
            Monthly limit reached ({MAX_HABITS_PER_MONTH}/{MAX_HABITS_PER_MONTH} habits for {monthLabel}). Edit or
            delete an existing habit to add another.
          </span>
        </div>
      )}

      <section className="card habits-progress-card">
        <div className="habits-progress-head">
          <div>
            <h2>Monthly Progress</h2>
            <p>
              {summary.eligibleDays > 0
                ? `${summary.totalCompletedEntries} of ${summary.totalPossibleEntries} check-ins completed across ${summary.eligibleDays} eligible ${summary.eligibleDays === 1 ? 'day' : 'days'} in ${monthLabel}`
                : `${monthLabel} has no eligible tracking days yet (future dates are excluded)`}
            </p>
          </div>
          <strong className="habits-progress-pct">{summary.overallPercentage}%</strong>
        </div>
        <div className="progress-track habits-progress-track">
          <i style={{ width: `${summary.overallPercentage}%` }} />
        </div>
      </section>

      <section className="card habits-calendar-card">
        <div className="habits-calendar-head">
          <div className="section-title">
            <div className="title-icon">
              <CalendarDays size={21} />
            </div>
            <div className="title-copy">
              <div className="title-line">
                <h2>{monthLabel} Tracking Calendar</h2>
                <span className="count-badge">{habits.length}</span>
              </div>
              <p>Mark daily completions. Future dates stay locked until that day arrives.</p>
            </div>
          </div>
          <div className="habits-legend" aria-label="Calendar legend">
            <span>
              <i className="legend-box done" /> Completed
            </span>
            <span>
              <i className="legend-box open" /> Incomplete
            </span>
            <span>
              <i className="legend-box future" /> Future
            </span>
          </div>
        </div>

        {isLoading ? (
          <div className="empty-state">
            <div>
              <CalendarDays size={22} />
            </div>
            <b>Loading habits</b>
            <span>Fetching your {monthLabel} tracker...</span>
          </div>
        ) : habits.length === 0 ? (
          <div className="habits-empty">
            <div className="empty-state">
              <div>
                <CheckSquare size={22} />
              </div>
              <b>No habits tracked for {monthLabel}</b>
              <span>Create up to {MAX_HABITS_PER_MONTH} personal habits to start building your monthly streak.</span>
            </div>
            <button type="button" className="primary" onClick={openAddModal}>
              <Plus size={16} /> Add your first habit
            </button>
          </div>
        ) : (
          <div className="habit-table-wrap">
            <table className="habit-table">
              <thead>
                <tr>
                  <th className="habit-col-sticky" scope="col">
                    Habit
                  </th>
                  {days.map((day) => (
                    <th
                      key={day.dateKey}
                      scope="col"
                      className={`habit-day-th ${day.isToday ? 'is-today' : ''} ${day.isFuture ? 'is-future' : ''}`}
                      title={day.dateKey}
                    >
                      <span>{day.weekday}</span>
                      <b>{day.day}</b>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {habits.map((habit) => {
                  const stats = computeHabitStats(habit, selectedYear, selectedMonth, todayKey);
                  return (
                    <tr key={habit.id}>
                      <th className="habit-col-sticky" scope="row">
                        <div className="habit-row-meta">
                          <div className="habit-row-text">
                            <b>{habit.name}</b>
                            {habit.description && <small>{habit.description}</small>}
                            <div className="habit-row-progress">
                              <div className="habit-mini-bar">
                                <i style={{ width: `${stats.percentage}%` }} />
                              </div>
                              <span>
                                {stats.completedCount}/{stats.eligibleDays} · {stats.percentage}%
                              </span>
                            </div>
                          </div>
                          <div className="habit-row-actions">
                            <button
                              type="button"
                              className="habit-icon-btn"
                              onClick={() => openEditModal(habit)}
                              aria-label={`Edit ${habit.name}`}
                              title="Edit habit"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              type="button"
                              className="habit-icon-btn danger"
                              onClick={() => setDeleteTarget(habit)}
                              aria-label={`Delete ${habit.name}`}
                              title="Delete habit"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </th>
                      {days.map((day) => {
                        const checked = (habit.completedDates || []).includes(day.dateKey);
                        return (
                          <td
                            key={day.dateKey}
                            className={`habit-day-td ${day.isToday ? 'is-today' : ''} ${day.isFuture ? 'is-future' : ''}`}
                          >
                            <button
                              type="button"
                              className={`habit-check ${checked ? 'checked' : ''} ${day.isFuture ? 'future' : ''}`}
                              disabled={day.isFuture}
                              onClick={() => handleToggleDate(habit, day)}
                              aria-pressed={checked}
                              aria-label={
                                day.isFuture
                                  ? `${habit.name} on ${day.dateKey} (future date locked)`
                                  : `${checked ? 'Unmark' : 'Mark'} ${habit.name} completed on ${day.dateKey}`
                              }
                              title={
                                day.isFuture
                                  ? 'Future dates cannot be marked as completed'
                                  : `${habit.name} · ${day.dateKey}`
                              }
                            >
                              {checked && <Check size={14} strokeWidth={2.8} />}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card habits-summary-card">
        <div className="habits-summary-head">
          <div className="section-title">
            <div className="title-icon">
              <Award size={21} />
            </div>
            <div className="title-copy">
              <div className="title-line">
                <h2>Monthly Summary</h2>
              </div>
              <p>Consistency graph for {monthLabel}</p>
            </div>
          </div>
          <span className={`pill ${summary.isPastMonth ? 'green' : summary.isCurrentMonth ? '' : 'gray'}`}>
            {summary.isPastMonth ? 'Month Completed' : summary.isCurrentMonth ? 'Current Month' : 'Upcoming Month'}
          </span>
        </div>

        {habits.length === 0 || summary.eligibleDays === 0 ? (
          <div className="empty-state">
            <div>
              <Award size={22} />
            </div>
            <b>No chart data for {monthLabel} yet</b>
            <span>
              {habits.length === 0
                ? 'Add habits and mark daily completions to see your monthly consistency graph.'
                : 'Future dates are excluded until the month begins.'}
            </span>
          </div>
        ) : (
          <div className="habits-chart-box">
            <div className="habits-chart-readout">
              <span>
                {activeDayPoint ? (
                  <>
                    Day {activeDayPoint.day} ({activeDayPoint.dateKey}):{' '}
                    <b>
                      {activeDayPoint.completedCount}/{activeDayPoint.totalHabits} habits ({activeDayPoint.percentage}%)
                    </b>
                  </>
                ) : (
                  'Hover or tap any day to inspect daily completion'
                )}
              </span>
              <span className="habits-chart-overall">
                Overall: <b>{summary.overallPercentage}%</b>
              </span>
            </div>

            <div className="habits-area-chart" role="img" aria-label={`Daily habit completion area chart for ${monthLabel}`}>
              <div className="habits-y-axis" aria-hidden="true">
                <span>100%</span>
                <span>50%</span>
                <span>0%</span>
              </div>
              <div className="habits-area-scroll">
                <div className="habits-area-inner">
                  <div className="habits-area-canvas">
                    <div className="habits-gridline top" aria-hidden="true" />
                    <div className="habits-gridline mid" aria-hidden="true" />
                    <div className="habits-gridline base" aria-hidden="true" />

                    <svg
                      className="habits-area-svg"
                      viewBox="0 0 1000 160"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient id="habitAreaFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#176af1" stopOpacity="0.26" />
                          <stop offset="100%" stopColor="#176af1" stopOpacity="0.02" />
                        </linearGradient>
                      </defs>
                      {areaChart.areaPath && <path d={areaChart.areaPath} fill="url(#habitAreaFill)" />}
                      {areaChart.linePath && (
                        <path
                          d={areaChart.linePath}
                          fill="none"
                          stroke="#176af1"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      )}
                    </svg>

                    <div
                      className="habits-area-overlay"
                      style={{ gridTemplateColumns: `repeat(${dailySeries.length}, minmax(16px, 1fr))` }}
                    >
                      {dailySeries.map((point) => {
                        const coord = areaChart.points.get(point.dateKey);
                        const isActive = activeDayPoint?.dateKey === point.dateKey;
                        return (
                          <button
                            key={point.dateKey}
                            type="button"
                            className={`habits-area-col ${point.isToday ? 'is-today' : ''} ${point.isFuture ? 'is-future' : ''} ${isActive ? 'active' : ''}`}
                            disabled={point.isFuture}
                            onMouseEnter={() => !point.isFuture && setHoveredDay(point)}
                            onFocus={() => !point.isFuture && setHoveredDay(point)}
                            onMouseLeave={() => setHoveredDay(null)}
                            aria-label={
                              point.isFuture
                                ? `Day ${point.day}: future date`
                                : `Day ${point.day}: ${point.completedCount} of ${point.totalHabits} habits (${point.percentage}%)`
                            }
                          >
                            {!point.isFuture && coord && (
                              <span
                                className={`habits-area-dot ${isActive ? 'active' : ''}`}
                                style={{ top: `${coord.yPct}%` }}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    className="habits-area-xaxis"
                    style={{ gridTemplateColumns: `repeat(${dailySeries.length}, minmax(16px, 1fr))` }}
                    aria-hidden="true"
                  >
                    {dailySeries.map((point) => (
                      <span
                        key={point.dateKey}
                        className={`habits-bar-day ${point.isToday ? 'is-today' : ''} ${point.isFuture ? 'is-future' : ''}`}
                      >
                        {point.day}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="habits-summary-strip">
          <div>
            <span>OVERALL</span>
            <b>
              {summary.overallPercentage}% ({summary.totalCompletedEntries}/{summary.totalPossibleEntries})
            </b>
          </div>
          <div>
            <span>TOTAL HABITS</span>
            <b>
              {summary.totalHabits} / {MAX_HABITS_PER_MONTH}
            </b>
          </div>
          <div>
            <span>MOST CONSISTENT</span>
            <b>
              {summary.mostConsistent
                ? `${summary.mostConsistent.habit.name} (${summary.mostConsistent.percentage}%)`
                : '—'}
            </b>
          </div>
          <div>
            <span>LEAST CONSISTENT</span>
            <b>
              {summary.leastConsistent
                ? `${summary.leastConsistent.habit.name} (${summary.leastConsistent.percentage}%)`
                : summary.totalHabits === 1
                  ? 'Need 2+ habits'
                  : '—'}
            </b>
          </div>
        </div>

        <div className="habits-motivation">
          <Sparkles size={16} />
          <span>{summary.motivationalMessage}</span>
        </div>
      </section>

      {formOpen && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="habit-modal-title">
          <section className="card scrum-modal">
            <div className="section-title">
              <div className="title-icon">
                <CheckSquare size={21} />
              </div>
              <div className="title-copy">
                <div className="title-line">
                  <h2 id="habit-modal-title">{editingHabit ? 'Edit Habit' : 'Add New Habit'}</h2>
                </div>
                <p>For {monthLabel}</p>
              </div>
            </div>

            <form className="pres-form" onSubmit={handleSaveHabit}>
              <label className="field-label">
                Habit name <span className="required">*</span>
                <input
                  type="text"
                  value={habitName}
                  onChange={(e) => setHabitName(e.target.value)}
                  placeholder="e.g. Morning Coding Practice"
                  maxLength={80}
                  autoFocus
                  required
                />
              </label>

              <label className="field-label">
                Description <span className="optional">OPTIONAL</span>
                <textarea
                  rows="3"
                  value={habitDescription}
                  onChange={(e) => setHabitDescription(e.target.value)}
                  placeholder="Short note about your daily goal..."
                  maxLength={140}
                />
              </label>

              <div className="scrum-modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingHabit(null);
                  }}
                  disabled={busy}
                >
                  Cancel
                </button>
                <button type="submit" className="primary" disabled={!habitName.trim() || busy}>
                  <Check size={16} />
                  {busy ? 'Saving...' : editingHabit ? 'Save Changes' : 'Add Habit'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div className="scrum-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="delete-habit-title">
          <section className="card scrum-modal">
            <div className="section-title">
              <div className="title-icon">
                <Trash2 size={21} />
              </div>
              <div className="title-copy">
                <div className="title-line">
                  <h2 id="delete-habit-title">Delete Habit?</h2>
                </div>
                <p>{deleteTarget.name}</p>
              </div>
            </div>
            <p className="scrum-modal-copy">
              Are you sure you want to remove <b>{deleteTarget.name}</b> from {monthLabel}? Its completion history for
              this month will be removed.
            </p>
            <div className="scrum-modal-actions">
              <button type="button" className="secondary" onClick={() => setDeleteTarget(null)} disabled={busy}>
                Cancel
              </button>
              <button type="button" className="decline-btn" onClick={handleDeleteHabit} disabled={busy}>
                {busy ? 'Deleting...' : 'Delete Habit'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
