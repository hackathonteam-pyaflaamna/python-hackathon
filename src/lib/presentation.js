import { addWeeks, format, isWednesday, nextWednesday } from 'date-fns';
import { PRESENTATION_STAGES, PRESENTATION_STATUSES } from './constants';
import { dateKey, localDate } from './dates';

/**
 * Return the next `count` Wednesday dates (YYYY-MM-DD) for TechSpark scheduling.
 * @param {number} count
 * @returns {{key:string,label:string}[]}
 */
export function upcomingWednesdays(count = 6) {
  const today = new Date();
  const first = isWednesday(today) ? today : nextWednesday(today);
  return Array.from({ length: count }, (_, idx) => {
    const d = addWeeks(first, idx);
    return {
      key: dateKey(d),
      label: format(d, 'EEE, MMM d, yyyy'),
    };
  });
}

/**
 * Check whether a YYYY-MM-DD date string falls on a Wednesday.
 * @param {string} key
 * @returns {boolean}
 */
export function isWednesdayKey(key) {
  if (!key) return false;
  return isWednesday(localDate(key));
}

/**
 * Return allowed evaluation result options for a given presentation stage.
 * @param {string} stage
 * @returns {string[]}
 */
export function allowedResultsForStage(stage) {
  if (stage === PRESENTATION_STAGES.INTERNAL) {
    return [PRESENTATION_STATUSES.SELECTED_FOR_MOCK, PRESENTATION_STATUSES.NEEDS_IMPROVEMENT];
  }
  if (stage === PRESENTATION_STAGES.MOCK) {
    return [PRESENTATION_STATUSES.READY_FOR_TECHSPARK, PRESENTATION_STATUSES.NEEDS_IMPROVEMENT];
  }
  if (stage === PRESENTATION_STAGES.TECHSPARK) {
    return [PRESENTATION_STATUSES.COMPLETED];
  }
  return [];
}

/**
 * Map a presentation status to its UI badge tone.
 * @param {string} status
 * @returns {'green'|'amber'|'blue'|'gray'}
 */
export function statusTone(status) {
  if (
    status === PRESENTATION_STATUSES.SELECTED_FOR_MOCK ||
    status === PRESENTATION_STATUSES.READY_FOR_TECHSPARK ||
    status === PRESENTATION_STATUSES.COMPLETED
  ) {
    return 'green';
  }
  if (status === PRESENTATION_STATUSES.NEEDS_IMPROVEMENT) {
    return 'amber';
  }
  if (status === PRESENTATION_STATUSES.SCHEDULED || status === PRESENTATION_STATUSES.RETAKE_SCHEDULED) {
    return 'blue';
  }
  return 'gray';
}
