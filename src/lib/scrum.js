import { addWeeks, endOfWeek, format, getISOWeek, getISOWeekYear, startOfWeek } from 'date-fns';

/**
 * Return metadata for the current or offset ISO week (Monday-Sunday).
 * @param {number} weekOffset
 * @returns {{weekKey:string,weekNumber:number,dateRange:string}}
 */
export function getWeekMeta(weekOffset = 0) {
  const target = addWeeks(new Date(), weekOffset);
  const start = startOfWeek(target, { weekStartsOn: 1 });
  const end = endOfWeek(target, { weekStartsOn: 1 });
  const weekNumber = getISOWeek(target);
  const year = getISOWeekYear(target);
  return {
    weekKey: `${year}-W${String(weekNumber).padStart(2, '0')}`,
    weekNumber,
    dateRange: `${format(start, 'MMM d')} – ${format(end, 'MMM d, yyyy')}`,
  };
}

/**
 * Shuffle an array using Fisher-Yates without mutating the source.
 * @template T
 * @param {T[]} items
 * @returns {T[]}
 */
function shuffleItems(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Randomly distribute active students into balanced teams (ideally 5-6 members,
 * never leaving a single-student remainder team) and assign one Scrum Leader per team.
 * @param {import('../types/models').Intern[]} students
 * @returns {import('../types/models').ScrumTeam[]}
 */
export function buildRandomScrumTeams(students) {
  const activeStudents = students.filter((s) => s.active !== false);
  const total = activeStudents.length;
  if (total === 0) return [];

  const shuffled = shuffleItems(activeStudents);
  const teamCount = Math.max(1, Math.ceil(total / 6));
  const baseSize = Math.floor(total / teamCount);
  const extraCount = total % teamCount;

  const teams = [];
  let cursor = 0;

  for (let idx = 0; idx < teamCount; idx += 1) {
    const size = baseSize + (idx < extraCount ? 1 : 0);
    const members = shuffled.slice(cursor, cursor + size);
    cursor += size;

    const leader = members[Math.floor(Math.random() * members.length)];
    teams.push({
      id: `team-${idx + 1}`,
      name: `Team ${String(idx + 1).padStart(2, '0')}`,
      leaderId: leader.id,
      leaderName: leader.name,
      members,
    });
  }

  return teams;
}
