import { format, getDaysInMonth } from 'date-fns';
import { dateKey } from './dates';

export const MAX_HABITS_PER_MONTH = 10;

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/**
 * Return today's local date key (YYYY-MM-DD).
 * @returns {string}
 */
export function getTodayKey() {
  return dateKey(new Date());
}

/**
 * Format a 1-based year and month into YYYY-MM.
 * @param {number} year
 * @param {number} month 1-12
 * @returns {string}
 */
export function getMonthKey(year, month) {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/**
 * Format a human-readable month/year label (e.g. "December 2026").
 * @param {number} year
 * @param {number} month 1-12
 * @returns {string}
 */
export function formatMonthLabel(year, month) {
  return `${MONTH_NAMES[month - 1] || ''} ${year}`.trim();
}

/**
 * Build the list of calendar day descriptors for a given year and month (1-12).
 * @param {number} year
 * @param {number} month 1-12
 * @param {string} [todayKey]
 * @returns {{day:number,dateKey:string,weekday:string,isToday:boolean,isFuture:boolean}[]}
 */
export function getMonthDays(year, month, todayKey = getTodayKey()) {
  const firstDay = new Date(year, month - 1, 1);
  const totalDays = getDaysInMonth(firstDay);
  const monthPrefix = getMonthKey(year, month);

  return Array.from({ length: totalDays }, (_, index) => {
    const day = index + 1;
    const d = new Date(year, month - 1, day);
    const key = `${monthPrefix}-${String(day).padStart(2, '0')}`;
    return {
      day,
      dateKey: key,
      weekday: format(d, 'EEE').slice(0, 2),
      isToday: key === todayKey,
      isFuture: key > todayKey,
    };
  });
}

/**
 * Count how many days in the selected month are eligible for tracking (excludes future dates).
 * @param {number} year
 * @param {number} month 1-12
 * @param {string} [todayKey]
 * @returns {number}
 */
export function getEligibleDaysCount(year, month, todayKey = getTodayKey()) {
  const monthKey = getMonthKey(year, month);
  const currentMonthKey = todayKey.slice(0, 7);

  if (monthKey > currentMonthKey) return 0;
  const totalDays = getDaysInMonth(new Date(year, month - 1, 1));
  if (monthKey < currentMonthKey) return totalDays;

  const todayDayOfMonth = Number(todayKey.slice(8, 10));
  return Math.min(totalDays, Math.max(0, todayDayOfMonth));
}

/**
 * Compute completion stats for a single habit in its month, excluding future dates.
 * @param {import('../types/models').HabitRecord} habit
 * @param {number} year
 * @param {number} month 1-12
 * @param {string} [todayKey]
 * @returns {{completedCount:number,eligibleDays:number,percentage:number}}
 */
export function computeHabitStats(habit, year, month, todayKey = getTodayKey()) {
  const monthKey = getMonthKey(year, month);
  const eligibleDays = getEligibleDaysCount(year, month, todayKey);
  const completedCount = (habit.completedDates || []).filter(
    (d) => d.startsWith(monthKey) && d <= todayKey,
  ).length;
  const percentage = eligibleDays > 0 ? Math.min(100, Math.round((completedCount / eligibleDays) * 100)) : 0;
  return { completedCount, eligibleDays, percentage };
}

/**
 * Compute today's habit completion progress from a month's habit list.
 * @param {import('../types/models').HabitRecord[]} habits
 * @param {string} [todayKey]
 * @returns {{completedToday:number,totalHabits:number,percentage:number}}
 */
export function getTodayProgress(habits, todayKey = getTodayKey()) {
  const totalHabits = habits.length;
  if (totalHabits === 0) return { completedToday: 0, totalHabits: 0, percentage: 0 };
  const completedToday = habits.filter((h) => (h.completedDates || []).includes(todayKey)).length;
  return {
    completedToday,
    totalHabits,
    percentage: Math.round((completedToday / totalHabits) * 100),
  };
}

/**
 * Return a short motivational message based on monthly completion percentage and state.
 * @param {number} percentage
 * @param {number} totalHabits
 * @param {number} eligibleDays
 * @returns {string}
 */
export function getMotivationalMessage(percentage, totalHabits, eligibleDays) {
  if (totalHabits === 0) {
    return 'Start small—add your first habit to begin building daily momentum this month.';
  }
  if (eligibleDays === 0) {
    return 'This month has not started yet. Plan your habits now and hit the ground running on day one.';
  }
  if (percentage >= 85) {
    return 'Outstanding consistency! Your daily discipline is turning effort into lasting habits.';
  }
  if (percentage >= 65) {
    return 'Great momentum this month! Keep showing up each day to push your consistency even higher.';
  }
  if (percentage >= 40) {
    return 'Steady progress—focus on completing one or two core habits first thing each morning.';
  }
  if (percentage > 0) {
    return 'Every checkmark counts. Aim for one small win tomorrow to build your rhythm.';
  }
  return 'A fresh slate awaits—check off just one habit today to start your streak.';
}

/**
 * Build per-day completion series for a selected month (excluding future dates from percentages).
 * @param {import('../types/models').HabitRecord[]} habits
 * @param {number} year
 * @param {number} month 1-12
 * @param {string} [todayKey]
 * @returns {{day:number,dateKey:string,isToday:boolean,isFuture:boolean,completedCount:number,totalHabits:number,percentage:number}[]}
 */
export function getDailyCompletionSeries(habits, year, month, todayKey = getTodayKey()) {
  const days = getMonthDays(year, month, todayKey);
  const totalHabits = habits.length;

  return days.map((d) => {
    if (d.isFuture || totalHabits === 0) {
      return {
        day: d.day,
        dateKey: d.dateKey,
        isToday: d.isToday,
        isFuture: d.isFuture,
        completedCount: 0,
        totalHabits,
        percentage: 0,
      };
    }
    const completedCount = habits.filter((h) => (h.completedDates || []).includes(d.dateKey)).length;
    const percentage = Math.min(100, Math.round((completedCount / totalHabits) * 100));
    return {
      day: d.day,
      dateKey: d.dateKey,
      isToday: d.isToday,
      isFuture: false,
      completedCount,
      totalHabits,
      percentage,
    };
  });
}

/**
 * Build smooth monotone SVG line and area paths for the monthly daily completion series.
 * Coordinates use a 1000x160 viewBox with baseline at y=148 and top at y=12.
 * @param {{day:number,dateKey:string,isToday:boolean,isFuture:boolean,completedCount:number,totalHabits:number,percentage:number}[]} series
 * @returns {{linePath:string,areaPath:string,points:Map<string,{xPct:number,yPct:number}>}}
 */
export function buildAreaChartPaths(series) {
  const SVG_WIDTH = 1000;
  const SVG_HEIGHT = 160;
  const BOTTOM_Y = 148;
  const PLOT_HEIGHT = 136;
  const totalDays = series.length || 1;

  const coords = series
    .filter((p) => !p.isFuture)
    .map((p) => {
      const idx = p.day - 1;
      const x = ((idx + 0.5) / totalDays) * SVG_WIDTH;
      const y = BOTTOM_Y - (p.percentage / 100) * PLOT_HEIGHT;
      return {
        dateKey: p.dateKey,
        x,
        y,
        xPct: ((idx + 0.5) / totalDays) * 100,
        yPct: (y / SVG_HEIGHT) * 100,
      };
    });

  const points = new Map(coords.map((c) => [c.dateKey, { xPct: c.xPct, yPct: c.yPct }]));
  if (coords.length === 0) return { linePath: '', areaPath: '', points };
  if (coords.length === 1) {
    return {
      linePath: `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`,
      areaPath: '',
      points,
    };
  }

  const n = coords.length;
  const dx = [];
  const slopes = [];
  for (let i = 0; i < n - 1; i += 1) {
    const deltaX = coords[i + 1].x - coords[i].x;
    dx.push(deltaX);
    slopes.push((coords[i + 1].y - coords[i].y) / deltaX);
  }

  const tangents = new Array(n).fill(0);
  tangents[0] = slopes[0];
  tangents[n - 1] = slopes[n - 2];
  for (let i = 1; i < n - 1; i += 1) {
    if (slopes[i - 1] * slopes[i] <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (2 * slopes[i - 1] * slopes[i]) / (slopes[i - 1] + slopes[i]);
    }
  }

  let linePath = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i += 1) {
    const cp1x = coords[i].x + dx[i] / 3;
    const cp1y = coords[i].y + (tangents[i] * dx[i]) / 3;
    const cp2x = coords[i + 1].x - dx[i] / 3;
    const cp2y = coords[i + 1].y - (tangents[i + 1] * dx[i]) / 3;
    linePath += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${coords[i + 1].x.toFixed(2)} ${coords[i + 1].y.toFixed(2)}`;
  }

  const areaPath = `${linePath} L ${coords[n - 1].x.toFixed(2)} ${BOTTOM_Y} L ${coords[0].x.toFixed(2)} ${BOTTOM_Y} Z`;
  return { linePath, areaPath, points };
}

/**
 * Compute the full monthly summary and consistency rankings for an intern's selected month.
 * @param {import('../types/models').HabitRecord[]} habits
 * @param {number} year
 * @param {number} month 1-12
 * @param {string} [todayKey]
 */
export function computeMonthlySummary(habits, year, month, todayKey = getTodayKey()) {
  const monthKey = getMonthKey(year, month);
  const currentMonthKey = todayKey.slice(0, 7);
  const isCurrentMonth = monthKey === currentMonthKey;
  const isPastMonth = monthKey < currentMonthKey;
  const isFutureMonth = monthKey > currentMonthKey;
  const eligibleDays = getEligibleDaysCount(year, month, todayKey);

  const perHabit = habits.map((habit) => ({
    habit,
    ...computeHabitStats(habit, year, month, todayKey),
  }));

  const totalHabits = habits.length;
  const totalCompletedEntries = perHabit.reduce((sum, item) => sum + item.completedCount, 0);
  const totalPossibleEntries = totalHabits * eligibleDays;
  const overallPercentage =
    totalPossibleEntries > 0 ? Math.min(100, Math.round((totalCompletedEntries / totalPossibleEntries) * 100)) : 0;

  let mostConsistent = null;
  let leastConsistent = null;
  let rankedHabits = [];
  if (perHabit.length > 0 && eligibleDays > 0) {
    rankedHabits = [...perHabit].sort((a, b) => {
      if (b.percentage !== a.percentage) return b.percentage - a.percentage;
      if (b.completedCount !== a.completedCount) return b.completedCount - a.completedCount;
      return a.habit.name.localeCompare(b.habit.name);
    });
    mostConsistent = rankedHabits[0];
    if (rankedHabits.length > 1) {
      leastConsistent = rankedHabits[rankedHabits.length - 1];
    }
  } else {
    rankedHabits = perHabit;
  }

  return {
    monthKey,
    isCurrentMonth,
    isPastMonth,
    isFutureMonth,
    eligibleDays,
    totalHabits,
    totalCompletedEntries,
    totalPossibleEntries,
    overallPercentage,
    mostConsistent,
    leastConsistent,
    rankedHabits,
    motivationalMessage: getMotivationalMessage(overallPercentage, totalHabits, eligibleDays),
  };
}
