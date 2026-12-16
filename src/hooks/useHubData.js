import { useQuery } from '@tanstack/react-query';
import { getAdvisors,getDays,getHolidays,getInterns,getNotifications,getRequests } from '../api';
/** @returns {{days:import('../types/models').SessionDay[],requests:import('../types/models').ExtensionRequest[]}} */
export function useHubData(){return {days:useQuery({queryKey:['days'],queryFn:getDays}).data||[],requests:useQuery({queryKey:['requests'],queryFn:getRequests}).data||[],advisors:useQuery({queryKey:['advisors'],queryFn:getAdvisors}).data||[],interns:useQuery({queryKey:['interns'],queryFn:getInterns}).data||[],holidays:useQuery({queryKey:['holidays'],queryFn:getHolidays}).data||[],notifications:useQuery({queryKey:['notifications'],queryFn:getNotifications}).data||[]};}
