// // src/api/dryline.ts

// import axios from './index';

// export interface SchedulePayload {
//   deviceId: string;
//   startTime: string;
//   endTime: string;
//   enableNotifications: boolean;
// }

// export const scheduleDrylineSession = async (payload: SchedulePayload) => {
//   const res = await axios.post('/api/dryline/schedule', payload);
//   return res.data;
// };

// // ✅ New: Get a specific schedule
// export const getDrylineSchedule = async (scheduleId: string) => {
//   const res = await axios.get(`/api/dryline/schedule/${scheduleId}`);
//   return res.data;
// };





import axios from './index';

export interface SchedulePayload {
  deviceId: string;
  // timing fields - some backends accept either startTime/durationMinutes or startAt/endAt
  type?: 'one-time' | 'recurring' | string;
  startTime?: string; // ISO string (alternative)
  durationMinutes?: number;
  startAt?: string; // ISO string
  endAt?: string; // ISO string
  phone?: string;
  timezone?: string;
}

// Create a new dryline schedule
export const scheduleDrylineSession = async (payload: SchedulePayload) => {
  const res = await axios.post('/api/dryline/schedule', payload);
  return res.data;
};

// Get a specific schedule by scheduleId
export const getDrylineSchedule = async (scheduleId: string) => {
  const res = await axios.get(`/api/dryline/schedule/${scheduleId}`);
  return res.data;
};

// Update a schedule (partial update). Used to toggle enableNotifications and other updatable fields
export const updateDrylineSchedule = async (scheduleId: string, body: { enableNotifications?: boolean }) => {
  const res = await axios.put(`/api/dryline/schedule/${scheduleId}`, body);
  return res.data;
};

// End an active drying session early (emergency stop)
export const endDrylineSession = async (scheduleId: string) => {
  const res = await axios.post(`/api/dryline/schedule/${scheduleId}/stop`);
  return res.data;
};

// Cancel a scheduled drying session (not active)
export const cancelDrylineSchedule = async (scheduleId: string) => {
  const res = await axios.delete(`/api/dryline/schedule/${scheduleId}`);
  return res.data;
};

// ✅ NEW: Get all schedules for a device
export const getDrylineSchedulesByDevice = async (deviceId: string) => {
  const res = await axios.get(`/api/dryline/schedules/${deviceId}`);
  return res.data;
};

// -------------------- Event endpoints --------------------
// Get all scheduled events
export const getDrylineEvents = async () => {
  const res = await axios.get('/api/dryline/events');
  return res.data;
};

// Get a single event
export const getDrylineEvent = async (eventId: string) => {
  const res = await axios.get(`/api/dryline/event/${eventId}`);
  return res.data;
};

// Update an event
export const updateDrylineEvent = async (eventId: string, body: { startTime?: string; durationMinutes?: number }) => {
  const res = await axios.put(`/api/dryline/event/${eventId}`, body);
  return res.data;
};

// Delete/cancel an event
export const deleteDrylineEvent = async (eventId: string) => {
  const res = await axios.delete(`/api/dryline/event/${eventId}`);
  return res.data;
};

// -------------------- Control endpoints --------------------
// Control a dryline device (generic)
export const controlDryline = async (body: { deviceId?: string; action: string; durationMinutes?: number }) => {
  const res = await axios.post('/api/dryline/control', body);
  return res.data;
};

// Control by device path (some backends expose per-device control)
export const controlDrylineForDevice = async (deviceId: string, body: { action: string; durationMinutes?: number }) => {
  const res = await axios.post(`/api/dryline/control/${deviceId}`, body);
  return res.data;
};

// // ✅ NEW: Get current status of a dryline device
// export const getDrylineDeviceStatus = async (deviceId: string) => {
//   const res = await axios.get(`/dryline/status/${deviceId}`);
//   return res.data;
// };


// Get device status including recent/upcoming schedules
export const getDrylineDeviceStatus = async (deviceId: string) => {
  const res = await axios.get(`api/dryline/status/${deviceId}`);
  return res.data.data; // Return only the `data` field
};
