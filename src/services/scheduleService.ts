/**
 * Schedule Service
 *
 * Centralized service for handling dryline schedule operations including:
 * - Schedule creation and validation
 * - Schedule management (cancel, update, delete)
 * - Session monitoring and status tracking
 * - Device ID management
 * - Time calculations and formatting
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DrylineAPI from '../api/dryline';
import * as NotificationService from './notificationService';

// Constants
export const DEVICE_ID_KEY = 'dryline_device_id';
export const SESSION_CHECK_INTERVAL = 30000; // 30 seconds
export const PAST_TIME_TOLERANCE_MS = 60000; // 1 minute tolerance for past times
export const MINIMUM_DURATION_MS = 5 * 60000; // 5 minutes
export const MAXIMUM_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours

// Timezone Configuration
// Set this to override auto-detection. If null, will auto-detect from device.
export const FORCE_TIMEZONE: string | null = 'Africa/Accra'; // Ghana timezone

// Types
export interface Schedule {
  id: string;
  startTime: string;
  endTime: string;
  deviceId?: string;
  status?: 'pending' | 'active' | 'completed' | 'cancelled';
  enableNotifications?: boolean;
}

export interface DeviceStatus {
  deviceId: string;
  isOpen: boolean;
  lastAction: string;
  lastActionTime: string;
  currentSchedule?: Schedule;
  upcomingSchedules?: Schedule[];
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  startDate?: Date;
  endDate?: Date;
}

export interface ScheduleProgress {
  progress: number; // 0-100
  remainingTime: string;
  elapsedTime: string;
  progressIndicator: string;
  isActive: boolean;
  isPending: boolean;
  isCompleted: boolean;
}

// ============================================================================
// Device ID Management
// ============================================================================

/**
 * Generate a unique device ID
 */
const generateDeviceId = (): string => {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 9);
  return `dryline-${random}${timestamp}`;
};

/**
 * Get or create device ID
 * Stored in AsyncStorage for persistence
 */
export const getOrCreateDeviceId = async (): Promise<string> => {
  try {
    let deviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (!deviceId) {
      deviceId = generateDeviceId();
      await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
      console.log('[ScheduleService] Created new device ID:', deviceId);
    }
    return deviceId;
  } catch (error) {
    console.error('[ScheduleService] Error managing device ID:', error);
    throw error;
  }
};

// ============================================================================
// Date/Time Utilities
// ============================================================================

/**
 * Get current timezone
 * Returns forced timezone if configured, otherwise auto-detects from device
 */
export const getUserTimezone = (): string => {
  try {
    // If timezone is forced in configuration, use that
    if (FORCE_TIMEZONE) {
      console.log(`[ScheduleService] Using forced timezone: ${FORCE_TIMEZONE}`);
      return FORCE_TIMEZONE;
    }

    // Otherwise, auto-detect from device
    const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    console.log(`[ScheduleService] Auto-detected timezone: ${detectedTimezone}`);
    return detectedTimezone;
  } catch (error) {
    console.error('[ScheduleService] Error getting timezone:', error);
    return 'Africa/Accra'; // Default fallback to Ghana timezone
  }
};

/**
 * Get timezone offset in minutes
 */
export const getTimezoneOffset = (): number => {
  return new Date().getTimezoneOffset();
};

/**
 * Format date to YYYY-MM-DD HH:mm (in local timezone) - 24-hour format
 */
export const formatDateTime = (date: Date): string => {
  if (!date || !(date instanceof Date) || isNaN(date.getTime())) {
    return '';
  }

  const pad = (n: number): string => n < 10 ? `0${n}` : n.toString();
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/**
 * Format date to readable format with 12-hour time (e.g., "Jan 15, 2025 02:30 PM")
 */
export const formatDateTime12Hour = (date: Date): string => {
  if (!date || !(date instanceof Date) || isNaN(date.getTime())) {
    return '';
  }

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[date.getMonth()];
  const day = date.getDate();
  const year = date.getFullYear();

  let hours = date.getHours();
  const minutes = date.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';

  hours = hours % 12;
  hours = hours ? hours : 12;

  const pad = (n: number): string => n < 10 ? `0${n}` : n.toString();
  return `${month} ${day}, ${year} ${pad(hours)}:${pad(minutes)} ${ampm}`;
};

/**
 * Parse date string to Date object (assumes local timezone)
 * Input: "2025-01-15 14:00" -> Creates Date in local timezone
 */
export const parseDateTime = (dateTimeStr: string): Date => {
  if (!dateTimeStr || typeof dateTimeStr !== 'string') {
    throw new Error('Invalid date string provided');
  }

  const parts = dateTimeStr.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/);
  if (!parts) {
    throw new Error(`Invalid date format: ${dateTimeStr}. Expected YYYY-MM-DD HH:mm`);
  }

  const [, year, month, day, hour, minute] = parts;
  // Create date in LOCAL timezone (not UTC)
  const date = new Date(
    parseInt(year, 10),
    parseInt(month, 10) - 1, // Month is 0-indexed
    parseInt(day, 10),
    parseInt(hour, 10),
    parseInt(minute, 10),
    0, // seconds
    0  // milliseconds
  );

  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date values in: ${dateTimeStr}`);
  }

  console.log(`[ScheduleService] Parsed "${dateTimeStr}" -> ${date.toISOString()} (${getUserTimezone()})`);
  return date;
};

/**
 * Format time only (HH:mm) - 24-hour format
 */
export const formatTime = (date: Date | string): string => {
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    const pad = (n: number): string => n < 10 ? `0${n}` : n.toString();
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  } catch (error) {
    return '--:--';
  }
};

/**
 * Format time in 12-hour format with AM/PM
 */
export const formatTime12Hour = (date: Date | string): string => {
  try {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (isNaN(d.getTime())) {
      return '--:-- --';
    }

    let hours = d.getHours();
    const minutes = d.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';

    // Convert to 12-hour format
    hours = hours % 12;
    hours = hours ? hours : 12; // 0 should be 12

    const pad = (n: number): string => n < 10 ? `0${n}` : n.toString();
    return `${pad(hours)}:${pad(minutes)} ${ampm}`;
  } catch (error) {
    return '--:-- --';
  }
};

/**
 * Get remaining time string
 */
export const getRemainingTime = (endTime: string): string => {
  if (!endTime) {
    return '--';
  }

  const end = new Date(endTime).getTime();
  const now = Date.now();
  const diff = end - now;

  if (diff <= 0) {
    return '0m';
  }

  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
};

/**
 * Get elapsed time string
 */
export const getElapsedTime = (startTime: string, endTime?: string): string => {
  if (!startTime) {
    return '--';
  }

  const start = new Date(startTime).getTime();
  const now = Date.now();
  const effectiveNow = endTime ? Math.min(now, new Date(endTime).getTime()) : now;
  const diff = Math.max(0, effectiveNow - start);

  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
};

// ============================================================================
// Progress Calculations
// ============================================================================

/**
 * Calculate progress percentage (0-100)
 */
export const calculateProgress = (startTime: string, endTime: string): number => {
  if (!startTime || !endTime) {
    return 0;
  }

  const start = new Date(startTime).getTime();
  const end = new Date(endTime).getTime();
  const now = Date.now();

  if (now <= start) {
    return 0;
  }
  if (now >= end) {
    return 100;
  }

  return Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
};

/**
 * Get schedule progress information
 */
export const getScheduleProgress = (schedule: Schedule | null): ScheduleProgress => {
  if (!schedule || !schedule.startTime || !schedule.endTime) {
    return {
      progress: 0,
      remainingTime: '--',
      elapsedTime: '--',
      progressIndicator: 'No active session',
      isActive: false,
      isPending: false,
      isCompleted: false,
    };
  }

  const now = Date.now();
  const start = new Date(schedule.startTime).getTime();
  const end = new Date(schedule.endTime).getTime();

  const isPending = now < start;
  const isActive = now >= start && now <= end;
  const isCompleted = now > end;

  const progress = calculateProgress(schedule.startTime, schedule.endTime);
  const remainingTime = getRemainingTime(schedule.endTime);
  const elapsedTime = getElapsedTime(schedule.startTime, schedule.endTime);

  let progressIndicator = 'No active session';
  if (isPending) {
    progressIndicator = 'Not started yet';
  } else if (isActive) {
    progressIndicator = `Active session - ${remainingTime} remaining`;
  } else if (isCompleted) {
    progressIndicator = 'Session completed';
  }

  return {
    progress,
    remainingTime,
    elapsedTime,
    progressIndicator,
    isActive,
    isPending,
    isCompleted,
  };
};

// ============================================================================
// Validation
// ============================================================================

/**
 * Validate schedule inputs
 */
export const validateSchedule = (startDateTime: string, endDateTime: string): ValidationResult => {
  const errors: string[] = [];

  // Check if inputs are provided
  if (!startDateTime?.trim()) {
    errors.push('Start date and time is required');
  }

  if (!endDateTime?.trim()) {
    errors.push('End date and time is required');
  }

  if (errors.length > 0) {
    return { isValid: false, errors };
  }

  try {
    const startDate = parseDateTime(startDateTime);
    const endDate = parseDateTime(endDateTime);
    const now = new Date();

    // Check if end time is after start time
    if (endDate <= startDate) {
      errors.push('End time must be after start time');
    }

    // Check if start time is too far in the past
    const timeDiffMs = now.getTime() - startDate.getTime();
    if (timeDiffMs > PAST_TIME_TOLERANCE_MS) {
      const minutesAgo = Math.round(timeDiffMs / 60000);
      errors.push(`Start time cannot be more than 1 minute in the past (currently ${minutesAgo} minutes ago)`);
    }

    // Check minimum duration
    const durationMs = endDate.getTime() - startDate.getTime();
    if (durationMs < MINIMUM_DURATION_MS) {
      errors.push('Session duration must be at least 5 minutes');
    }

    // Check maximum duration
    if (durationMs > MAXIMUM_DURATION_MS) {
      errors.push('Session duration cannot exceed 24 hours');
    }

    return {
      isValid: errors.length === 0,
      errors,
      startDate: errors.length === 0 ? startDate : undefined,
      endDate: errors.length === 0 ? endDate : undefined,
    };
  } catch (error) {
    errors.push((error as Error).message);
    return { isValid: false, errors };
  }
};

// ============================================================================
// API Wrappers with Notifications
// ============================================================================

/**
 * Create a new schedule
 *
 * IMPORTANT: startDate and endDate should be in LOCAL timezone
 * The function will convert them to ISO string (UTC) for the API
 */
export const createSchedule = async (
  deviceId: string,
  startDate: Date,
  endDate: Date,
  options?: {
    phone?: string;
    enableNotifications?: boolean;
  }
): Promise<any> => {
  try {
    const timezone = getUserTimezone();
    const startISO = startDate.toISOString();
    const endISO = endDate.toISOString();

    const payload = {
      deviceId,
      type: 'one-time',
      startAt: startISO,
      endAt: endISO,
      phone: options?.phone,
      enableNotifications: options?.enableNotifications ?? true,
      timezone, // Send user's timezone to backend
    };

    console.log('[ScheduleService] Creating schedule:');
    console.log('  Local Start:', formatDateTime(startDate), `(${timezone})`);
    console.log('  Local End:', formatDateTime(endDate), `(${timezone})`);
    console.log('  ISO Start:', startISO);
    console.log('  ISO End:', endISO);
    console.log('  Timezone:', timezone);
    console.log('  Payload:', JSON.stringify(payload, null, 2));

    const response = await DrylineAPI.scheduleDrylineSession(payload);

    // Send notification with local time (12-hour format)
    await NotificationService.displayNotification({
      title: 'Schedule Created',
      body: `Drying session scheduled from ${formatTime12Hour(startDate)} to ${formatTime12Hour(endDate)} (${timezone})`,
      type: 'schedule',
      data: {
        scheduleId: response?.id || response?.data?.id,
        deviceId,
        startTime: startISO,
        endTime: endISO,
        timezone,
      },
    });

    return response;
  } catch (error) {
    console.error('[ScheduleService] Error creating schedule:', error);
    throw error;
  }
};

/**
 * Cancel a schedule
 */
export const cancelSchedule = async (scheduleId: string): Promise<void> => {
  try {
    await DrylineAPI.cancelDrylineSchedule(scheduleId);

    // Send notification
    await NotificationService.displayNotification({
      title: 'Schedule Cancelled',
      body: 'Your drying schedule has been cancelled',
      type: 'schedule',
      data: { scheduleId },
    });

    console.log('[ScheduleService] Schedule cancelled:', scheduleId);
  } catch (error) {
    console.error('[ScheduleService] Error cancelling schedule:', error);
    throw error;
  }
};

/**
 * Update schedule
 */
export const updateSchedule = async (
  scheduleId: string,
  updates: { enableNotifications?: boolean }
): Promise<any> => {
  try {
    const response = await DrylineAPI.updateDrylineSchedule(scheduleId, updates);
    console.log('[ScheduleService] Schedule updated:', scheduleId);
    return response;
  } catch (error) {
    console.error('[ScheduleService] Error updating schedule:', error);
    throw error;
  }
};

/**
 * Get schedule details
 */
export const getSchedule = async (scheduleId: string): Promise<Schedule> => {
  try {
    const response = await DrylineAPI.getDrylineSchedule(scheduleId);
    const schedule = response?.schedule ?? response?.data ?? response;

    if (!schedule) {
      throw new Error('Schedule not found');
    }

    // Normalize fields
    return {
      id: schedule.id,
      startTime: schedule.startTime || schedule.startAt || schedule.start,
      endTime: schedule.endTime || schedule.endAt || schedule.end,
      deviceId: schedule.deviceId || schedule.device,
      status: schedule.status,
      enableNotifications: schedule.enableNotifications ?? schedule.notifications ?? true,
    };
  } catch (error) {
    console.error('[ScheduleService] Error fetching schedule:', error);
    throw error;
  }
};

/**
 * Get schedules for device
 */
export const getDeviceSchedules = async (deviceId: string): Promise<Schedule[]> => {
  try {
    const response = await DrylineAPI.getDrylineSchedulesByDevice(deviceId);

    if (!response?.success || !Array.isArray(response.schedules)) {
      return [];
    }

    // Map and normalize
    return response.schedules.map((s: any) => ({
      id: s.id,
      startTime: s.startTime || s.startAt,
      endTime: s.endTime || s.endAt,
      deviceId: s.deviceId,
      status: s.status,
      enableNotifications: s.enableNotifications ?? true,
    }));
  } catch (error) {
    console.error('[ScheduleService] Error fetching device schedules:', error);
    return [];
  }
};

/**
 * Get device status
 */
export const getDeviceStatus = async (deviceId: string): Promise<DeviceStatus | null> => {
  try {
    const rawStatus = await DrylineAPI.getDrylineDeviceStatus(deviceId);

    // Normalize schedule objects
    const normalizeSchedule = (s: any): Schedule | null => {
      if (!s) {
        return null;
      }
      return {
        id: s.id,
        startTime: s.startTime || s.startAt || s.start,
        endTime: s.endTime || s.endAt || s.end,
        deviceId: s.deviceId,
        status: s.status,
        enableNotifications: s.enableNotifications,
      };
    };

    const normalized: DeviceStatus = {
      deviceId: rawStatus?.deviceId || deviceId,
      isOpen: rawStatus?.isOpen ?? false,
      lastAction: rawStatus?.lastAction || 'unknown',
      lastActionTime: rawStatus?.lastActionTime || new Date().toISOString(),
      currentSchedule: normalizeSchedule(rawStatus?.currentSchedule ?? rawStatus?.current_session) || undefined,
      upcomingSchedules: Array.isArray(rawStatus?.upcomingSchedules)
        ? rawStatus.upcomingSchedules.map(normalizeSchedule).filter(Boolean) as Schedule[]
        : Array.isArray(rawStatus?.schedules)
          ? rawStatus.schedules.map(normalizeSchedule).filter(Boolean) as Schedule[]
          : [],
    };

    return normalized;
  } catch (error: any) {
    if (error?.response?.status === 404) {
      console.log('[ScheduleService] Device not found (404)');
    } else {
      console.error('[ScheduleService] Error fetching device status:', error);
    }
    return null;
  }
};

/**
 * Find active schedule for device
 */
export const findActiveSchedule = (deviceStatus: DeviceStatus | null): Schedule | null => {
  if (!deviceStatus) {
    return null;
  }

  // Check current schedule first
  if (deviceStatus.currentSchedule) {
    return deviceStatus.currentSchedule;
  }

  // Check upcoming schedules for one that's currently active
  const now = new Date();
  const active = deviceStatus.upcomingSchedules?.find((s) => {
    const start = new Date(s.startTime);
    const end = new Date(s.endTime);
    return now >= start && now <= end;
  });

  return active || null;
};
