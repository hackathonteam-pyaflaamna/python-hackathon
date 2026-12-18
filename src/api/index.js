import { api, extractApiError } from './client';
import { ROLES } from '../lib/constants';
import { getTodayKey } from '../lib/habits';

export const endpoints = {
  token: '/auth/token/',
  refresh: '/auth/token/refresh/',
  logout: '/auth/logout/',
  me: '/auth/me/',
  sessions: '/sessions/',
  sessionsGenerate: '/sessions/generate/',
  sessionsAutoFillNext: '/sessions/auto-fill-next/',
  requests: '/extensions/',
  picker: '/picker/state/',
  pickerAttendance: '/picker/attendance/',
  pickerSpin: '/picker/spin/',
  pickerConfirm: '/picker/confirm/',
  pickerUndo: '/picker/undo/',
  attendance: '/attendance/',
  notifications: '/notifications/',
  notificationsReadAll: '/notifications/read-all/',
  advisors: '/advisors/',
  advisorsOrder: '/advisors/order/',
  interns: '/interns/',
  internsImport: '/interns/import/',
  holidays: '/holidays/',
  settings: '/settings/',
  audit: '/audit-log/',
  analytics: '/analytics/',
  scrum: '/scrum/teams/',
  scrumGenerate: '/scrum/teams/generate/',
  scrumAssignNew: '/scrum/teams/assign-new/',
  presentations: '/presentations/',
  habits: '/habits/',
  requeue: '/requeue/',
  requeuePick: '/requeue/pick/',
};

async function requestOrThrow(fn, fallbackMsg) {
  try {
    return await fn();
  } catch (err) {
    throw new Error(extractApiError(err, fallbackMsg));
  }
}

export async function loginUser({ email, password }) {
  return requestOrThrow(async () => {
    const { data: tokens } = await api.post(endpoints.token, { email, password });
    localStorage.setItem('accessToken', tokens.access);
    localStorage.setItem('refreshToken', tokens.refresh);
    const { data: me } = await api.get(endpoints.me);
    localStorage.setItem('bridgeonUser', JSON.stringify(me));
    return me;
  }, 'Invalid email or password.');
}

export async function getCurrentUser() {
  return (await api.get(endpoints.me)).data;
}

export async function logoutUser() {
  const refresh = localStorage.getItem('refreshToken');
  try {
    if (refresh) {
      await api.post(endpoints.logout, { refresh });
    }
  } catch {
    // Ignore blacklist errors on logout; still clear local tokens.
  } finally {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('bridgeonUser');
  }
}

function toPagedResult(data, page, pageSize) {
  if (Array.isArray(data)) {
    const start = (page - 1) * pageSize;
    return {
      count: data.length,
      next: start + pageSize < data.length ? String(page + 1) : null,
      previous: page > 1 ? String(page - 1) : null,
      results: data.slice(start, start + pageSize),
    };
  }
  return {
    count: data?.count ?? 0,
    next: data?.next ?? null,
    previous: data?.previous ?? null,
    results: Array.isArray(data?.results) ? data.results : [],
  };
}

/** @returns {Promise<import('../types/models').SessionDay[]>} */
export async function getDays(params) {
  const extra = params && typeof params === 'object' && !('queryKey' in params) ? params : {};
  const { data } = await api.get(endpoints.sessions, { params: { all: true, ...extra } });
  return Array.isArray(data) ? data : data?.results || [];
}

/** @returns {Promise<{count:number,next:string|null,previous:string|null,results:import('../types/models').SessionDay[]}>} */
export async function getDaysPage({ page = 1, pageSize = 5, ...params } = {}) {
  const { data } = await api.get(endpoints.sessions, {
    params: { page, page_size: pageSize, ...params },
  });
  return toPagedResult(data, page, pageSize);
}

export async function createSession({ date, dayType = 'normal', autoFill = false }) {
  return requestOrThrow(
    async () => (await api.post(endpoints.sessions, { date, day_type: dayType, auto_fill: autoFill })).data,
    'Could not create session day.',
  );
}

export async function generateSessions({ from, to, dayType = 'normal', autoFill = true }) {
  return requestOrThrow(
    async () => (await api.post(endpoints.sessionsGenerate, { from, to, day_type: dayType, auto_fill: autoFill })).data,
    'Could not generate sessions.',
  );
}

export async function assignSlot({ sessionId, slotId, internId, reason = '' }) {
  return requestOrThrow(
    async () =>
      (await api.post(`${endpoints.sessions}${sessionId}/slots/${slotId}/assign/`, { intern_id: internId, reason })).data,
    'Could not assign slot.',
  );
}

export async function acknowledgeSlot({ sessionId, slotId }) {
  return requestOrThrow(
    async () => (await api.post(`${endpoints.sessions}${sessionId}/slots/${slotId}/acknowledge/`, {})).data,
    'Could not acknowledge slot.',
  );
}

export async function completeSlot({ sessionId, slotId, status, note = '' }) {
  return requestOrThrow(
    async () => (await api.post(`${endpoints.sessions}${sessionId}/slots/${slotId}/complete/`, { status, note })).data,
    'Could not update slot status.',
  );
}

export async function autoFillSession({ sessionId, reason = '' }) {
  return requestOrThrow(
    async () => (await api.post(`${endpoints.sessions}${sessionId}/auto-fill/`, { reason })).data,
    'Could not auto-fill session.',
  );
}

export async function autoFillNextSession({ reason = '' } = {}) {
  return requestOrThrow(
    async () => (await api.post(endpoints.sessionsAutoFillNext, { reason })).data,
    'Could not auto-fill next session.',
  );
}

export async function rescheduleSession({ sessionId, date, reason = '' }) {
  return requestOrThrow(
    async () => (await api.post(`${endpoints.sessions}${sessionId}/reschedule/`, { date, reason })).data,
    'Could not reschedule session day.',
  );
}

export async function deleteSession(sessionId) {
  return requestOrThrow(
    async () => (await api.delete(`${endpoints.sessions}${sessionId}/`)).data,
    'Could not remove scheduled session.',
  );
}

export async function swapSessionSlots({ sessionId, slotAId, slotBId, reason = '' }) {
  return requestOrThrow(
    async () =>
      (await api.post(`${endpoints.sessions}${sessionId}/swap/`, { slot_a_id: slotAId, slot_b_id: slotBId, reason })).data,
    'Could not swap slots.',
  );
}

export async function toggleSessionLock({ sessionId, lock, reason = '' }) {
  return requestOrThrow(
    async () => (await api.post(`${endpoints.sessions}${sessionId}/${lock ? 'lock' : 'unlock'}/`, { reason })).data,
    'Could not update session lock.',
  );
}

/** @returns {Promise<import('../types/models').ExtensionRequest[]>} */
export async function getRequests() {
  return (await api.get(endpoints.requests)).data;
}

export async function createExtension({ sessionDate, reason, note = '' }) {
  return requestOrThrow(
    async () => (await api.post(endpoints.requests, { session_date: sessionDate, reason, note })).data,
    'Could not submit extension request.',
  );
}

export async function decideExtension({ id, decision, comment = '' }) {
  return requestOrThrow(
    async () => (await api.post(`${endpoints.requests}${id}/decision/`, { decision, comment })).data,
    'Could not process extension decision.',
  );
}

/** @returns {Promise<import('../types/models').Advisor[]>} */
export async function getAdvisors() {
  return (await api.get(endpoints.advisors)).data;
}

export async function createAdvisor({ name, email, password }) {
  return requestOrThrow(
    async () => (await api.post(endpoints.advisors, { name, email, password })).data,
    'Could not create advisor.',
  );
}

export async function updateAdvisor({ id, name, email, password, active }) {
  const payload = {};
  if (name !== undefined) payload.name = name;
  if (email !== undefined) payload.email = email;
  if (password) payload.password = password;
  if (active !== undefined) payload.active = active;
  return requestOrThrow(
    async () => (await api.patch(`${endpoints.advisors}${id}/`, payload)).data,
    'Could not update advisor.',
  );
}

export async function deleteAdvisor(id) {
  return requestOrThrow(
    async () => (await api.delete(`${endpoints.advisors}${id}/`)).data,
    'Could not delete advisor.',
  );
}

export async function reorderAdvisors(orderedIds) {
  return requestOrThrow(
    async () => (await api.patch(endpoints.advisorsOrder, { ordered_ids: orderedIds })).data,
    'Could not reorder advisors.',
  );
}

/** @returns {Promise<import('../types/models').Intern[]>} */
export async function getInterns(params) {
  const extra = params && typeof params === 'object' && !('queryKey' in params) ? params : {};
  const { data } = await api.get(endpoints.interns, { params: { all: true, ...extra } });
  return Array.isArray(data) ? data : data?.results || [];
}

/** @returns {Promise<{count:number,next:string|null,previous:string|null,results:import('../types/models').Intern[]}>} */
export async function getInternsPage({ page = 1, pageSize = 10, ...params } = {}) {
  const { data } = await api.get(endpoints.interns, {
    params: { page, page_size: pageSize, ...params },
  });
  return toPagedResult(data, page, pageSize);
}

export async function createIntern({ name, email, password, advisorId, rotationOrder, active = true }) {
  return requestOrThrow(
    async () =>
      (
        await api.post(endpoints.interns, {
          name,
          email,
          password,
          ...(advisorId ? { advisor_id: advisorId } : {}),
          ...(rotationOrder ? { rotation_order: Number(rotationOrder) } : {}),
          active,
        })
      ).data,
    'Could not create intern.',
  );
}

export async function updateIntern({ id, name, email, password, advisorId, rotationOrder, active }) {
  const payload = {};
  if (name !== undefined) payload.name = name;
  if (email !== undefined) payload.email = email;
  if (password) payload.password = password;
  if (advisorId !== undefined) payload.advisor_id = advisorId || null;
  if (rotationOrder !== undefined && rotationOrder !== '') payload.rotation_order = Number(rotationOrder);
  if (active !== undefined) payload.active = active;
  return requestOrThrow(
    async () => (await api.patch(`${endpoints.interns}${id}/`, payload)).data,
    'Could not update intern.',
  );
}

export async function deleteIntern(id) {
  return requestOrThrow(
    async () => (await api.delete(`${endpoints.interns}${id}/`)).data,
    'Could not delete intern.',
  );
}

/** @returns {Promise<import('../types/models').Holiday[]>} */
export async function getHolidays() {
  return (await api.get(endpoints.holidays)).data;
}

export async function createHoliday({ date, name, type = 'company' }) {
  return requestOrThrow(
    async () => (await api.post(endpoints.holidays, { date, name, type })).data,
    'Could not add holiday.',
  );
}

export async function deleteHoliday(id) {
  return requestOrThrow(
    async () => (await api.delete(`${endpoints.holidays}${id}/`)).data,
    'Could not delete holiday.',
  );
}

/** @returns {Promise<import('../types/models').Notification[]>} */
export async function getNotifications() {
  return (await api.get(endpoints.notifications)).data;
}

export async function markNotificationRead(id, read = true) {
  return (await api.patch(`${endpoints.notifications}${id}/`, { read })).data;
}

export async function markAllNotificationsRead() {
  return (await api.post(endpoints.notificationsReadAll, {})).data;
}

export async function getSettings() {
  return (await api.get(endpoints.settings)).data;
}

export async function updateSettings(payload) {
  return requestOrThrow(
    async () => (await api.patch(endpoints.settings, payload)).data,
    'Could not update settings.',
  );
}

export async function getAuditLogs(params) {
  return (await api.get(endpoints.audit, { params })).data;
}

export async function getAnalytics(params) {
  return (await api.get(endpoints.analytics, { params })).data;
}

export async function getRequeueList(date) {
  return requestOrThrow(
    async () => (await api.get(endpoints.requeue, { params: date ? { date } : undefined })).data,
    'Could not load postponed and needs-improvement list.',
  );
}

export async function getDailyAttendance(date) {
  return requestOrThrow(
    async () => (await api.get(endpoints.attendance, { params: date ? { date } : undefined })).data,
    'Could not load attendance.',
  );
}

export async function updateDailyAttendance({ date, presentIds }) {
  return requestOrThrow(
    async () =>
      (
        await api.put(endpoints.attendance, {
          ...(date ? { date } : {}),
          present_ids: presentIds,
        })
      ).data,
    'Could not update attendance.',
  );
}

export async function pickFromRequeue({ sessionId, slotId, internId, reason = '' }) {
  return requestOrThrow(
    async () =>
      (
        await api.post(endpoints.requeuePick, {
          session_id: sessionId,
          slot_id: slotId,
          ...(internId ? { intern_id: internId } : {}),
          reason,
        })
      ).data,
    'Could not pick intern for slot.',
  );
}

export async function getPickerState(date) {
  try {
    return (await api.get(endpoints.picker, { params: date ? { date } : undefined })).data;
  } catch (err) {
    if (err?.response?.status === 404 || err?.response?.status === 400) {
      return null;
    }
    throw new Error(extractApiError(err, 'Could not load picker state.'));
  }
}

export async function updatePickerAttendance({ date, presentIds }) {
  return requestOrThrow(
    async () => (await api.put(endpoints.pickerAttendance, { date, present_ids: presentIds })).data,
    'Could not update attendance.',
  );
}

export async function spinPicker({ date, onlyUnpresented = false }) {
  return requestOrThrow(
    async () => (await api.post(endpoints.pickerSpin, { date, only_unpresented: onlyUnpresented })).data,
    'Could not spin picker.',
  );
}

export async function confirmPicker({ date, spinId }) {
  return requestOrThrow(
    async () => (await api.post(endpoints.pickerConfirm, { date, spin_id: spinId })).data,
    'Could not confirm pick.',
  );
}

export async function undoPicker({ date, reason }) {
  return requestOrThrow(
    async () => (await api.post(endpoints.pickerUndo, { date, reason })).data,
    'Could not undo pick.',
  );
}

/** @param {string} weekKey @returns {Promise<import('../types/models').WeeklyScrumAllocation|null>} */
export async function getScrumAllocation(weekKey) {
  return requestOrThrow(async () => {
    const data = (await api.get(endpoints.scrum, { params: { week: weekKey } })).data;
    return data && typeof data === 'object' && Array.isArray(data.teams) ? data : null;
  }, 'Could not fetch weekly scrum teams.');
}

/** @param {{weekKey:string,regenerate?:boolean}} payload @returns {Promise<import('../types/models').WeeklyScrumAllocation>} */
export async function generateScrumAllocation({ weekKey, regenerate = false }) {
  return requestOrThrow(
    async () => (await api.post(endpoints.scrumGenerate, { week_key: weekKey, regenerate })).data,
    'Could not generate weekly scrum teams.',
  );
}

/** @param {{weekKey:string}} payload @returns {Promise<import('../types/models').WeeklyScrumAllocation>} */
export async function assignNewInternsToScrum({ weekKey }) {
  return requestOrThrow(
    async () => (await api.post(endpoints.scrumAssignNew, { week_key: weekKey })).data,
    'Could not add new interns to existing teams.',
  );
}

/** @param {{teamId:string,name?:string,leaderId?:string,memberIds?:string[]}} payload */
export async function updateScrumTeam({ teamId, name, leaderId, memberIds }) {
  const payload = {};
  if (name !== undefined) payload.name = name;
  if (leaderId !== undefined) payload.leader_id = leaderId;
  if (memberIds !== undefined) payload.member_ids = memberIds;
  return requestOrThrow(
    async () => (await api.patch(`${endpoints.scrum}${teamId}/`, payload)).data,
    'Could not update scrum team.',
  );
}

function assertManager(user) {
  if (!user || (user.role !== ROLES.ADMIN && user.role !== ROLES.ADVISOR)) {
    throw new Error('Only advisors and administrators can manage presentations.');
  }
}

/** @returns {Promise<import('../types/models').PresentationRecord[]>} */
export async function getPresentations() {
  return (await api.get(endpoints.presentations)).data;
}

/** @param {{intern:import('../types/models').Intern,topic?:string,scheduledDate?:string,user:import('../types/models').User}} payload */
export async function addPresentationIntern({ intern, topic, scheduledDate, user }) {
  assertManager(user);
  return requestOrThrow(async () => {
    await api.post(endpoints.presentations, {
      intern_id: intern.id,
      topic: topic?.trim() || 'Technical Presentation',
      scheduled_date: scheduledDate || null,
    });
    return getPresentations();
  }, 'Could not add intern to presentation pipeline.');
}

/** @param {{id:string,user:import('../types/models').User}} payload */
export async function removePresentationIntern({ id, user }) {
  assertManager(user);
  return requestOrThrow(async () => {
    await api.delete(`${endpoints.presentations}${id}/`);
    return getPresentations();
  }, 'Could not remove intern from presentation pipeline.');
}

/** @param {{id:string,date:string,isRetake?:boolean,user:import('../types/models').User}} payload */
export async function schedulePresentation({ id, date, isRetake = false, user }) {
  assertManager(user);
  if (!date) throw new Error('Please choose a presentation date.');
  return requestOrThrow(async () => {
    await api.post(`${endpoints.presentations}${id}/schedule/`, { date, is_retake: isRetake });
    return getPresentations();
  }, 'Could not schedule presentation.');
}

/** @param {{id:string,result:string,feedback:string,nextDate?:string,user:import('../types/models').User}} payload */
export async function evaluatePresentation({ id, result, feedback, nextDate, user }) {
  assertManager(user);
  return requestOrThrow(async () => {
    await api.post(`${endpoints.presentations}${id}/evaluate/`, {
      result,
      feedback: feedback?.trim() || '',
      next_date: nextDate || null,
    });
    return getPresentations();
  }, 'Could not save evaluation.');
}

function assertIntern(user) {
  if (!user || user.role !== ROLES.INTERN || !user.id) {
    throw new Error('Personal habits are only accessible to logged-in interns.');
  }
}

/** @param {{user:import('../types/models').User,monthKey?:string}} payload @returns {Promise<import('../types/models').HabitRecord[]>} */
export async function getHabits({ user, monthKey }) {
  assertIntern(user);
  return requestOrThrow(
    async () => (await api.get(endpoints.habits, { params: monthKey ? { month: monthKey } : undefined })).data,
    'Could not load habits.',
  );
}

/** @param {{user:import('../types/models').User,monthKey:string,name:string,description?:string}} payload @returns {Promise<import('../types/models').HabitRecord[]>} */
export async function createHabit({ user, monthKey, name, description = '' }) {
  assertIntern(user);
  const cleanName = name?.trim() || '';
  if (!cleanName) throw new Error('Please enter a habit name.');
  if (!/^\d{4}-\d{2}$/.test(monthKey || '')) throw new Error('Invalid month selected.');
  return requestOrThrow(async () => {
    await api.post(endpoints.habits, {
      month_key: monthKey,
      name: cleanName,
      description: description?.trim() || '',
    });
    return getHabits({ user, monthKey });
  }, 'Could not create habit.');
}

/** @param {{user:import('../types/models').User,id:string,monthKey?:string,name:string,description?:string}} payload @returns {Promise<import('../types/models').HabitRecord[]>} */
export async function updateHabit({ user, id, monthKey, name, description = '' }) {
  assertIntern(user);
  const cleanName = name?.trim() || '';
  if (!cleanName) throw new Error('Please enter a habit name.');
  return requestOrThrow(async () => {
    const { data: updated } = await api.patch(`${endpoints.habits}${id}/`, {
      name: cleanName,
      description: description?.trim() || '',
    });
    return getHabits({ user, monthKey: monthKey || updated.monthKey });
  }, 'Could not update habit.');
}

/** @param {{user:import('../types/models').User,id:string,monthKey?:string}} payload @returns {Promise<import('../types/models').HabitRecord[]>} */
export async function deleteHabit({ user, id, monthKey }) {
  assertIntern(user);
  return requestOrThrow(async () => {
    await api.delete(`${endpoints.habits}${id}/`);
    return getHabits({ user, monthKey });
  }, 'Could not delete habit.');
}

/** @param {{user:import('../types/models').User,id:string,dateKey:string}} payload @returns {Promise<import('../types/models').HabitRecord[]>} */
export async function toggleHabitDate({ user, id, dateKey }) {
  assertIntern(user);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey || '')) throw new Error('Invalid date.');
  if (dateKey > getTodayKey()) throw new Error('Future dates cannot be marked as completed.');
  return requestOrThrow(async () => {
    const { data: updated } = await api.post(`${endpoints.habits}${id}/toggle/`, { date_key: dateKey });
    return getHabits({ user, monthKey: updated.monthKey || dateKey.slice(0, 7) });
  }, 'Could not update habit check-in.');
}
