import { ROLES } from '../lib/constants';
/** @param {import('../types/models').User} user @param {string[]} allowed @returns {boolean} */
export const hasRole=(user,allowed)=>Boolean(user&&allowed.includes(user.role));
/** @param {import('../types/models').User} user @returns {string} */
export const defaultRoute=(user)=>user?.role===ROLES.INTERN?'/':user?.role===ROLES.ADVISOR?'/':'/';
