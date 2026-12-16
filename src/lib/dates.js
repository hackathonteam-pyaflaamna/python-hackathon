import { addDays, format, isWeekend, parseISO } from 'date-fns';
/** Return a date key without converting it through UTC. @param {Date} date @returns {string} */
export const dateKey = (date) => format(date, 'yyyy-MM-dd');
/** Build upcoming working day keys. @param {number} count @param {string[]} holidays @returns {string[]} */
export function nextWorkingDays(count = 3, holidays = []) { const days=[]; let d=new Date(); while(days.length<count){d=addDays(d,1); const key=dateKey(d); if(!isWeekend(d)&&!holidays.includes(key)) days.push(key);} return days; }
/** Parse a local date key for display. @param {string} key @returns {Date} */
export const localDate = (key) => parseISO(`${key}T12:00:00`);
