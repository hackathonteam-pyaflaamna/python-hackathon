import { api } from './client';
import { advisors, days, holidays, initialHabits, initialPresentations, interns, notifications, requests } from '../mocks/data';
import { PRESENTATION_STAGES, PRESENTATION_STATUSES, ROLES } from '../lib/constants';
import { getTodayKey, MAX_HABITS_PER_MONTH } from '../lib/habits';
import { allowedResultsForStage, isWednesdayKey } from '../lib/presentation';
import { buildRandomScrumTeams } from '../lib/scrum';
const mock=true;
const SCRUM_STORAGE_KEY='bridgeonScrumAllocations';
const PRESENTATION_STORAGE_KEY='bridgeonPresentations';
const HABITS_STORAGE_KEY='bridgeonInternHabits';
/** Endpoint map to confirm against DRF: GET /dashboard/, /sessions/?from=&to=, /requests/, /picker/state/, /notifications/, /scrum/teams/, /presentations/, /habits/; POST /auth/token/, /sessions/{id}/assign/, /requests/{id}/decision/, /picker/spin/, /picker/confirm/, /picker/undo/, /scrum/teams/generate/, /presentations/, /habits/. */
export const endpoints={dashboard:'/dashboard/',sessions:'/sessions/',requests:'/extensions/',picker:'/picker/state/',notifications:'/notifications/',advisors:'/advisors/',interns:'/interns/',holidays:'/holidays/',audit:'/audit-log/',scrum:'/scrum/teams/',scrumGenerate:'/scrum/teams/generate/',presentations:'/presentations/',habits:'/habits/'};
/** @returns {Promise<import('../types/models').SessionDay[]>} */ export async function getDays(){if(mock)return days;return (await api.get(endpoints.sessions)).data;}
/** @returns {Promise<import('../types/models').ExtensionRequest[]>} */ export async function getRequests(){if(mock)return requests;return (await api.get(endpoints.requests)).data;}
/** @returns {Promise<import('../types/models').Advisor[]>} */ export async function getAdvisors(){if(mock)return advisors;return (await api.get(endpoints.advisors)).data;}
/** @returns {Promise<import('../types/models').Intern[]>} */ export async function getInterns(){if(mock)return interns;return (await api.get(endpoints.interns)).data;}
/** @returns {Promise<import('../types/models').Holiday[]>} */ export async function getHolidays(){if(mock)return holidays;return (await api.get(endpoints.holidays)).data;}
/** @returns {Promise<import('../types/models').Notification[]>} */ export async function getNotifications(){if(mock)return notifications;return (await api.get(endpoints.notifications)).data;}

function readStoredScrum(){try{return JSON.parse(localStorage.getItem(SCRUM_STORAGE_KEY)||'{}');}catch{return {};}}

/** @param {string} weekKey @returns {Promise<import('../types/models').WeeklyScrumAllocation|null>} */
export async function getScrumAllocation(weekKey){
  if(mock){const store=readStoredScrum();return store[weekKey]||null;}
  return (await api.get(endpoints.scrum,{params:{week:weekKey}})).data;
}

/** @param {{weekKey:string,weekNumber:number,dateRange:string,user:import('../types/models').User}} payload @returns {Promise<import('../types/models').WeeklyScrumAllocation>} */
export async function generateScrumAllocation({weekKey,weekNumber,dateRange,user}){
  if(mock){
    const store=readStoredScrum();
    if(store[weekKey])throw new Error(`Teams have already been generated for Week ${weekNumber}.`);
    const activeStudents=interns.filter((s)=>s.active!==false);
    const teams=buildRandomScrumTeams(activeStudents);
    const allocation={weekKey,weekNumber,dateRange,generatedAt:new Date().toISOString(),generatedBy:user?.name||'Advisor',totalStudents:activeStudents.length,teams};
    store[weekKey]=allocation;
    localStorage.setItem(SCRUM_STORAGE_KEY,JSON.stringify(store));
    return allocation;
  }
  return (await api.post(endpoints.scrumGenerate,{weekKey})).data;
}

function assertManager(user){
  if(!user||(user.role!==ROLES.ADMIN&&user.role!==ROLES.ADVISOR)){
    throw new Error('Only advisors and administrators can manage presentations.');
  }
}

function readStoredPresentations(){
  try{
    const raw=localStorage.getItem(PRESENTATION_STORAGE_KEY);
    if(raw)return JSON.parse(raw);
    localStorage.setItem(PRESENTATION_STORAGE_KEY,JSON.stringify(initialPresentations));
    return initialPresentations;
  }catch{
    return initialPresentations;
  }
}

function writeStoredPresentations(list){
  localStorage.setItem(PRESENTATION_STORAGE_KEY,JSON.stringify(list));
  return list;
}

/** @returns {Promise<import('../types/models').PresentationRecord[]>} */
export async function getPresentations(){
  if(mock)return readStoredPresentations();
  return (await api.get(endpoints.presentations)).data;
}

/** @param {{intern:import('../types/models').Intern,topic?:string,scheduledDate?:string,user:import('../types/models').User}} payload */
export async function addPresentationIntern({intern,topic,scheduledDate,user}){
  assertManager(user);
  if(mock){
    const list=readStoredPresentations();
    if(list.some((p)=>p.internId===intern.id)){
      throw new Error(`${intern.name} is already in the presentation pipeline.`);
    }
    const advisor=advisors.find((a)=>a.id===intern.advisorId);
    const record={
      id:`p-${Date.now()}`,
      internId:intern.id,
      internName:intern.name,
      internEmail:intern.email,
      advisorName:advisor?.name||'Advisor',
      topic:topic?.trim()||'Technical Presentation',
      stage:PRESENTATION_STAGES.INTERNAL,
      status:scheduledDate?PRESENTATION_STATUSES.SCHEDULED:PRESENTATION_STATUSES.NOT_STARTED,
      scheduledDate:scheduledDate||undefined,
      feedback:'',
      history:[],
      updatedAt:new Date().toISOString(),
    };
    return writeStoredPresentations([record,...list]);
  }
  return (await api.post(endpoints.presentations,{internId:intern.id,topic,scheduledDate})).data;
}

/** @param {{id:string,user:import('../types/models').User}} payload */
export async function removePresentationIntern({id,user}){
  assertManager(user);
  if(mock){
    const list=readStoredPresentations();
    return writeStoredPresentations(list.filter((p)=>p.id!==id));
  }
  return (await api.delete(`${endpoints.presentations}${id}/`)).data;
}

/** @param {{id:string,date:string,isRetake?:boolean,user:import('../types/models').User}} payload */
export async function schedulePresentation({id,date,isRetake=false,user}){
  assertManager(user);
  if(!date)throw new Error('Please choose a presentation date.');
  if(mock){
    const list=readStoredPresentations();
    const current=list.find((p)=>p.id===id);
    if(!current)throw new Error('Presentation record not found.');
    if(current.status===PRESENTATION_STATUSES.COMPLETED){
      throw new Error('Completed presentations cannot be rescheduled.');
    }
    if(current.stage===PRESENTATION_STAGES.TECHSPARK&&!isWednesdayKey(date)){
      throw new Error('TechSpark presentations can only be scheduled on a Wednesday.');
    }
    if(current.scheduledDate===date&&!isRetake){
      throw new Error('This intern is already scheduled on that date.');
    }
    const next=list.map((p)=>p.id!==id?p:{
      ...p,
      status:isRetake?PRESENTATION_STATUSES.RETAKE_SCHEDULED:PRESENTATION_STATUSES.SCHEDULED,
      scheduledDate:isRetake?p.scheduledDate:date,
      retakeDate:isRetake?date:undefined,
      updatedAt:new Date().toISOString(),
    });
    return writeStoredPresentations(next);
  }
  return (await api.post(`${endpoints.presentations}${id}/schedule/`,{date,isRetake})).data;
}

/** @param {{id:string,result:string,feedback:string,nextDate?:string,user:import('../types/models').User}} payload */
export async function evaluatePresentation({id,result,feedback,nextDate,user}){
  assertManager(user);
  if(mock){
    const list=readStoredPresentations();
    const current=list.find((p)=>p.id===id);
    if(!current)throw new Error('Presentation record not found.');
    const allowed=allowedResultsForStage(current.stage);
    if(!allowed.includes(result)){
      throw new Error(`Invalid transition "${result}" for ${current.stage}.`);
    }
    const entry={
      id:`eval-${Date.now()}`,
      stage:current.stage,
      result,
      feedback:feedback?.trim()||'',
      scheduledDate:current.retakeDate||current.scheduledDate,
      evaluatedBy:user.name,
      evaluatedAt:new Date().toISOString(),
    };
    let nextStage=current.stage;
    let nextStatus=result;
    let scheduledDate=current.scheduledDate;
    let retakeDate=current.retakeDate;
    let completedAt=current.completedAt;

    if(result===PRESENTATION_STATUSES.SELECTED_FOR_MOCK){
      nextStage=PRESENTATION_STAGES.MOCK;
      nextStatus=nextDate?PRESENTATION_STATUSES.SCHEDULED:PRESENTATION_STATUSES.NOT_STARTED;
      scheduledDate=nextDate||undefined;
      retakeDate=undefined;
    }else if(result===PRESENTATION_STATUSES.READY_FOR_TECHSPARK){
      if(nextDate&&!isWednesdayKey(nextDate)){
        throw new Error('TechSpark presentations can only be scheduled on a Wednesday.');
      }
      nextStage=PRESENTATION_STAGES.TECHSPARK;
      nextStatus=nextDate?PRESENTATION_STATUSES.SCHEDULED:PRESENTATION_STATUSES.READY_FOR_TECHSPARK;
      scheduledDate=nextDate||undefined;
      retakeDate=undefined;
    }else if(result===PRESENTATION_STATUSES.NEEDS_IMPROVEMENT){
      nextStage=current.stage;
      nextStatus=nextDate?PRESENTATION_STATUSES.RETAKE_SCHEDULED:PRESENTATION_STATUSES.NEEDS_IMPROVEMENT;
      retakeDate=nextDate||undefined;
    }else if(result===PRESENTATION_STATUSES.COMPLETED){
      nextStage=PRESENTATION_STAGES.TECHSPARK;
      nextStatus=PRESENTATION_STATUSES.COMPLETED;
      completedAt=new Date().toISOString();
    }

    const next=list.map((p)=>p.id!==id?p:{
      ...p,
      stage:nextStage,
      status:nextStatus,
      scheduledDate,
      retakeDate,
      feedback:feedback?.trim()||p.feedback,
      completedAt,
      history:[...p.history,entry],
      updatedAt:new Date().toISOString(),
    });
    return writeStoredPresentations(next);
  }
  return (await api.post(`${endpoints.presentations}${id}/evaluate/`,{result,feedback,nextDate})).data;
}

function assertIntern(user){
  if(!user||user.role!==ROLES.INTERN||!user.id){
    throw new Error('Personal habits are only accessible to logged-in interns.');
  }
}

function readStoredHabits(){
  try{
    const raw=localStorage.getItem(HABITS_STORAGE_KEY);
    if(raw!==null)return JSON.parse(raw);
    localStorage.setItem(HABITS_STORAGE_KEY,JSON.stringify(initialHabits));
    return initialHabits;
  }catch{
    return initialHabits;
  }
}

function writeStoredHabits(list){
  localStorage.setItem(HABITS_STORAGE_KEY,JSON.stringify(list));
  return list;
}

function filterInternMonthHabits(list,internId,monthKey){
  return list.filter((h)=>h.internId===internId&&(!monthKey||h.monthKey===monthKey));
}

/** @param {{user:import('../types/models').User,monthKey?:string}} payload @returns {Promise<import('../types/models').HabitRecord[]>} */
export async function getHabits({user,monthKey}){
  assertIntern(user);
  if(mock){
    const list=readStoredHabits();
    return filterInternMonthHabits(list,user.id,monthKey);
  }
  return (await api.get(endpoints.habits,{params:monthKey?{month:monthKey}:undefined})).data;
}

/** @param {{user:import('../types/models').User,monthKey:string,name:string,description?:string}} payload @returns {Promise<import('../types/models').HabitRecord[]>} */
export async function createHabit({user,monthKey,name,description=''}){
  assertIntern(user);
  const cleanName=name?.trim()||'';
  if(!cleanName)throw new Error('Please enter a habit name.');
  if(!/^\d{4}-\d{2}$/.test(monthKey||''))throw new Error('Invalid month selected.');
  if(mock){
    const list=readStoredHabits();
    const existingForMonth=filterInternMonthHabits(list,user.id,monthKey);
    if(existingForMonth.length>=MAX_HABITS_PER_MONTH){
      throw new Error(`Monthly limit of ${MAX_HABITS_PER_MONTH} habits reached for this month.`);
    }
    const now=new Date().toISOString();
    const record={
      id:`hab-${Date.now()}-${Math.random().toString(36).slice(2,6)}`,
      internId:user.id,
      monthKey,
      name:cleanName,
      description:description?.trim()||'',
      completedDates:[],
      createdAt:now,
      updatedAt:now,
    };
    const next=writeStoredHabits([...list,record]);
    return filterInternMonthHabits(next,user.id,monthKey);
  }
  return (await api.post(endpoints.habits,{monthKey,name:cleanName,description:description?.trim()||''})).data;
}

/** @param {{user:import('../types/models').User,id:string,name:string,description?:string}} payload @returns {Promise<import('../types/models').HabitRecord[]>} */
export async function updateHabit({user,id,name,description=''}){
  assertIntern(user);
  const cleanName=name?.trim()||'';
  if(!cleanName)throw new Error('Please enter a habit name.');
  if(mock){
    const list=readStoredHabits();
    const target=list.find((h)=>h.id===id);
    if(!target)throw new Error('Habit not found.');
    if(target.internId!==user.id)throw new Error('You do not have permission to edit this habit.');
    const now=new Date().toISOString();
    const next=writeStoredHabits(
      list.map((h)=>h.id!==id?h:{...h,name:cleanName,description:description?.trim()||'',updatedAt:now}),
    );
    return filterInternMonthHabits(next,user.id,target.monthKey);
  }
  return (await api.patch(`${endpoints.habits}${id}/`,{name:cleanName,description:description?.trim()||''})).data;
}

/** @param {{user:import('../types/models').User,id:string}} payload @returns {Promise<import('../types/models').HabitRecord[]>} */
export async function deleteHabit({user,id}){
  assertIntern(user);
  if(mock){
    const list=readStoredHabits();
    const target=list.find((h)=>h.id===id);
    if(!target)throw new Error('Habit not found.');
    if(target.internId!==user.id)throw new Error('You do not have permission to delete this habit.');
    const next=writeStoredHabits(list.filter((h)=>h.id!==id));
    return filterInternMonthHabits(next,user.id,target.monthKey);
  }
  return (await api.delete(`${endpoints.habits}${id}/`)).data;
}

/** @param {{user:import('../types/models').User,id:string,dateKey:string}} payload @returns {Promise<import('../types/models').HabitRecord[]>} */
export async function toggleHabitDate({user,id,dateKey}){
  assertIntern(user);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(dateKey||''))throw new Error('Invalid date.');
  if(dateKey>getTodayKey())throw new Error('Future dates cannot be marked as completed.');
  if(mock){
    const list=readStoredHabits();
    const target=list.find((h)=>h.id===id);
    if(!target)throw new Error('Habit not found.');
    if(target.internId!==user.id)throw new Error('You do not have permission to update this habit.');
    if(!dateKey.startsWith(target.monthKey)){
      throw new Error('Date does not belong to this habit month.');
    }
    const exists=target.completedDates.includes(dateKey);
    const completedDates=exists
      ?target.completedDates.filter((d)=>d!==dateKey)
      :[...target.completedDates,dateKey].sort();
    const next=writeStoredHabits(
      list.map((h)=>h.id!==id?h:{...h,completedDates,updatedAt:new Date().toISOString()}),
    );
    return filterInternMonthHabits(next,user.id,target.monthKey);
  }
  return (await api.post(`${endpoints.habits}${id}/toggle/`,{dateKey})).data;
}
