import { api } from './client';
import { advisors, days, holidays, interns, notifications, requests } from '../mocks/data';
const mock=true;
/** Endpoint map to confirm against DRF: GET /dashboard/, /sessions/?from=&to=, /requests/, /picker/state/, /notifications/; POST /auth/token/, /sessions/{id}/assign/, /requests/{id}/decision/, /picker/spin/, /picker/confirm/, /picker/undo/. */
export const endpoints={dashboard:'/dashboard/',sessions:'/sessions/',requests:'/extensions/',picker:'/picker/state/',notifications:'/notifications/',advisors:'/advisors/',interns:'/interns/',holidays:'/holidays/',audit:'/audit-log/'};
/** @returns {Promise<import('../types/models').SessionDay[]>} */ export async function getDays(){if(mock)return days;return (await api.get(endpoints.sessions)).data;}
/** @returns {Promise<import('../types/models').ExtensionRequest[]>} */ export async function getRequests(){if(mock)return requests;return (await api.get(endpoints.requests)).data;}
/** @returns {Promise<import('../types/models').Advisor[]>} */ export async function getAdvisors(){if(mock)return advisors;return (await api.get(endpoints.advisors)).data;}
/** @returns {Promise<import('../types/models').Intern[]>} */ export async function getInterns(){if(mock)return interns;return (await api.get(endpoints.interns)).data;}
/** @returns {Promise<import('../types/models').Holiday[]>} */ export async function getHolidays(){if(mock)return holidays;return (await api.get(endpoints.holidays)).data;}
/** @returns {Promise<import('../types/models').Notification[]>} */ export async function getNotifications(){if(mock)return notifications;return (await api.get(endpoints.notifications)).data;}
