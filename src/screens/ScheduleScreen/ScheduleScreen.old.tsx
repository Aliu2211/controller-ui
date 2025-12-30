/* eslint-disable @typescript-eslint/no-unused-vars */
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Switch,
  FlatList,
  Alert,
  Platform,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { Button, TextInput } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import { scheduleDrylineSession, getDrylineSchedule, cancelDrylineSchedule, getDrylineDeviceStatus, getDrylineSchedulesByDevice, updateDrylineSchedule } from '../../api/dryline';
import { sendNotification } from '../../api/notifications';
import { getFcmToken } from '../../utils/fcmUtils';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Types
interface Schedule {
  id: string;
  startTime: string;
  endTime: string;
  deviceId?: string;
  status?: string;
  enableNotifications?: boolean;
}

interface DeviceStatus {
  deviceId: string;
  isOpen: boolean;
  lastAction: string;
  lastActionTime: string;
  currentSchedule?: Schedule;
  upcomingSchedules?: Schedule[];
}

interface ValidationResult {
  isValid: boolean;
  errors: string[];
  startDate?: Date;
  endDate?: Date;
}

interface ApiError {
  response?: {
    status?: number;
    data?: {
      message?: string;
      error?: string;
    };
  };
  message?: string;
}

// Constants
const DEVICE_ID_KEY = 'dryline_device_id';
const SESSION_CHECK_INTERVAL = 30000; // 30 seconds
const PAST_TIME_TOLERANCE_MS = 60000; // 1 minute tolerance for past times

// Utility Functions
const generateDeviceId = (): string => {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substr(2, 9);
  return `dryline-${random}${timestamp}`;
};

const getOrCreateDeviceId = async (): Promise<string> => {
  let deviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = generateDeviceId();
    await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
  }
  return deviceId;
};

const formatDateTime = (date: Date): string => {
  if (!date || !(date instanceof Date) || isNaN(date.getTime())) {
    return '';
  }

  const pad = (n: number): string => n < 10 ? `0${n}` : n.toString();
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const parseDateTime = (dateTimeStr: string): Date => {
  if (!dateTimeStr || typeof dateTimeStr !== 'string') {
    throw new Error('Invalid date string provided');
  }

  const parts = dateTimeStr.match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/);
  if (!parts) {
    throw new Error(`Invalid date format: ${dateTimeStr}. Expected YYYY-MM-DD HH:mm`);
  }

  const [, year, month, day, hour, minute] = parts;
  const date = new Date(
    parseInt(year, 10),
    parseInt(month, 10) - 1, // Month is 0-indexed
    parseInt(day, 10),
    parseInt(hour, 10),
    parseInt(minute, 10)
  );

  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date values in: ${dateTimeStr}`);
  }

  return date;
};

const validateScheduleInputs = (startDateTime: string, endDateTime: string): ValidationResult => {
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

    // Check minimum duration (optional - add if needed)
    const durationMs = endDate.getTime() - startDate.getTime();
    const minimumDurationMs = 5 * 60000; // 5 minutes
    if (durationMs < minimumDurationMs) {
      errors.push('Session duration must be at least 5 minutes');
    }

    // Check maximum duration (optional - add if needed)
    const maxDurationMs = 24 * 60 * 60 * 1000; // 24 hours
    if (durationMs > maxDurationMs) {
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

const calculateProgress = (startTime: string, endTime: string): number => {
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

const getRemainingTime = (endTime: string): string => {
  if (!endTime) {
    return '--';
  }

  const end = new Date(endTime).getTime();
  const now = Date.now();
  const diff = end - now;

  if (diff <= 0) {
    return '0h 0m';
  }

  const hours = Math.floor(diff / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
};

const getElapsedTime = (startTime: string, endTime?: string): string => {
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

const getProgressIndicator = (startTime: string, endTime: string): string => {
  if (!startTime || !endTime) {
    return 'No active session';
  }

  const now = Date.now();
  const start = new Date(startTime).getTime();
  const end = new Date(endTime).getTime();

  if (now <= start) {
    return 'Not started yet';
  }
  if (now >= end) {
    return 'Session completed';
  }

  const elapsed = now - start;
  const elapsedMinutes = Math.floor(elapsed / (1000 * 60));
  const remaining = getRemainingTime(endTime);

  return `Active session - ${remaining} remaining`;
};

const ScheduleScreen = () => {
  const navigation = useNavigation();
  const [selected, setSelected] = useState<number | null>(2);
  const [autoClose, setAutoClose] = useState(false);

  // State for start and end date/time
  const [startDateTime, setStartDateTime] = useState('');
  const [endDateTime, setEndDateTime] = useState('');

  // Picker state
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [pickerMode, setPickerMode] = useState<'date' | 'time'>('date');
  const [tempDate, setTempDate] = useState<Date | null>(null);

  // Session and schedule state
  const [recentSchedules, setRecentSchedules] = useState<Schedule[]>([]);
  const [session, setSession] = useState<Schedule | null>(null);
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus | null>(null);
  const [loadingRecent, setLoadingRecent] = useState(false);
  const [loadingSession, setLoadingSession] = useState(true);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [fcmToken, setFcmToken] = useState<string | null>(null);
  const [isScheduling, setIsScheduling] = useState(false);
  const [deletingScheduleId, setDeletingScheduleId] = useState<string | null>(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalSchedule, setModalSchedule] = useState<Schedule | null>(null);
  const [modalLoading, setModalLoading] = useState(false);

  // Load FCM token from storage
  useEffect(() => {
    const loadFcmToken = async () => {
      try {
        const token = await getFcmToken();
        setFcmToken(token);
      } catch (error) {
        console.log('Error loading FCM token:', error);
      }
    };
    loadFcmToken();
  }, []);

  // Helper function to send notifications
  const sendScheduleNotification = async (title: string, body: string) => {
    if (!fcmToken) {
      console.log('No FCM token available for notifications');
      return;
    }

    try {
      await sendNotification({ token: fcmToken, title, body });
      console.log('Notification sent successfully');
    } catch (error) {
      console.error('Failed to send notification:', error);
    }
  };

  // Fetch recent schedules from backend
  const fetchRecentSchedules = useCallback(async () => {
    if (!deviceId) {
      setRecentSchedules([]);
      return;
    }

    setLoadingRecent(true);
    try {
      const res = await getDrylineSchedulesByDevice(deviceId);
      if (res && res.success && Array.isArray(res.schedules)) {
        // Map backend fields to UI fields
        const mapped = res.schedules.map((s: any) => ({
          ...s,
          startTime: s.startAt,
          endTime: s.endAt,
          enableNotifications: s.enableNotifications ?? true,
        }));
        setRecentSchedules(mapped);
      } else {
        setRecentSchedules([]);
      }
    } catch (err) {
      console.error('Error fetching recent schedules:', err);
      setRecentSchedules([]);
    } finally {
      setLoadingRecent(false);
    }
  }, [deviceId]);

  // Check for active session
  const checkActiveSession = useCallback(async () => {
    if (!deviceId) {
      setSession(null);
      setDeviceStatus(null);
      setLoadingSession(false);
      return;
    }

    setLoadingSession(true);
    try {
      const rawStatus = await getDrylineDeviceStatus(deviceId);
      console.log('Device status response (raw):', rawStatus);

      // Normalize shape: ensure currentSchedule and upcomingSchedules have startTime/endTime
      const normalizeSchedule = (s: any) => {
        if (!s) {
          return null;
        }
        return {
          ...s,
          startTime: s.startTime || s.startAt || s.start || null,
          endTime: s.endTime || s.endAt || s.end || null,
        };
      };

      const normalized: any = {
        ...rawStatus,
        currentSchedule: normalizeSchedule(rawStatus?.currentSchedule ?? rawStatus?.current_session ?? null),
        upcomingSchedules: Array.isArray(rawStatus?.upcomingSchedules)
          ? rawStatus.upcomingSchedules.map(normalizeSchedule)
          : Array.isArray(rawStatus?.schedules)
            ? rawStatus.schedules.map(normalizeSchedule)
            : [],
      };

      setDeviceStatus(normalized);

      // Find active schedule
      const currentSchedule = normalized?.currentSchedule ||
        (normalized?.upcomingSchedules && normalized.upcomingSchedules.find((s: Schedule) => {
          const now = new Date();
          const start = new Date(s.startTime);
          const end = new Date(s.endTime);
          return now >= start && now <= end;
        }));

      if (currentSchedule?.id) {
        console.log('Found active schedule:', currentSchedule);
        setSession(currentSchedule);
      } else {
        console.log('No active schedule found');
        setSession(null);
      }
    } catch (err) {
      const error = err as ApiError;
      if (error?.response?.status === 404) {
        console.log('No active session or device not found (404)');
      } else {
        console.error('Error checking active session:', err);
      }
      setSession(null);
      setDeviceStatus(null);
    } finally {
      setLoadingSession(false);
    }
  }, [deviceId]);

  // Initialize device ID and fetch data
  useEffect(() => {
    const initializeDevice = async () => {
      try {
        const id = await getOrCreateDeviceId();
        setDeviceId(id);
      } catch (error) {
        console.error('Error initializing device ID:', error);
      }
    };

    initializeDevice();
  }, []);

  // Fetch data when device ID is ready
  useEffect(() => {
    if (deviceId) {
      checkActiveSession();
      fetchRecentSchedules();
    }
  }, [deviceId, checkActiveSession, fetchRecentSchedules]);

  // Auto-refresh session status
  useEffect(() => {
    if (!deviceId) {return;}

    const interval = setInterval(() => {
      if (!loadingSession) {
        checkActiveSession();
      }
    }, SESSION_CHECK_INTERVAL);

    return () => clearInterval(interval);
  }, [deviceId, loadingSession, checkActiveSession]);

  // Calculate progress and display values
  const activeSchedule = deviceStatus?.currentSchedule || session;
  const progress = activeSchedule ? calculateProgress(activeSchedule.startTime, activeSchedule.endTime) : 0;
  const currentTime = formatDateTime(new Date()).split(' ')[1] || '--:--';
  const closeTime = activeSchedule ? formatDateTime(new Date(activeSchedule.endTime)).split(' ')[1] : '--:--';
  const remaining = activeSchedule ? getRemainingTime(activeSchedule.endTime) : '--';
  const progressIndicator = activeSchedule ? getProgressIndicator(activeSchedule.startTime, activeSchedule.endTime) : '';

  // Determine UI states
  const isSessionActive = !!session;
  const hasScheduleToCancel = !!(deviceStatus?.currentSchedule?.id || session?.id);

  // Helper: whether user can create the requested schedule
  const canSchedule = () => {
    // If there's no active schedule, allow
    if (!activeSchedule) {
      return true;
    }

    // If scheduling a session, only allow it if its start is strictly after the active session end
    try {
      const start = startDateTime ? parseDateTime(startDateTime) : null;
      const activeEnd = new Date(activeSchedule.endTime);
      if (!start) {
        return false;
      }
      return start.getTime() > activeEnd.getTime();
    } catch {
      return false; // invalid input => cannot schedule
    }
  };

  // Schedule a drying session
  const handleSchedule = async () => {
    console.log('Schedule button clicked');
    console.log('Start DateTime:', startDateTime);
    console.log('End DateTime:', endDateTime);

    if (!deviceId) {
      Alert.alert('Device Error', 'Device ID not ready. Please wait a moment and try again.');
      return;
    }

    // Parse start/end inputs to ISO strings. Don't enforce strict validation here — server will accept or return errors.
    let startDate: Date;
    let endDate: Date;

    try {
      startDate = parseDateTime(startDateTime);
      endDate = parseDateTime(endDateTime);
    } catch (err) {
      Alert.alert('Invalid Date', (err as Error).message || 'Please provide valid start and end date/time in format YYYY-MM-DD HH:mm');
      return;
    }

    // Prevent double submissions
    if (isScheduling) {
      return;
    }

    setIsScheduling(true);
    try {
      const payload = {
        deviceId: deviceId,
        type: 'one-time',
        startAt: startDate.toISOString(),
        endAt: endDate.toISOString(),
        // optional: include phone and timezone if available
        phone: '0575060117',
        enableNotifications: true,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      };

      console.log('Sending payload:', payload);
      const res = await scheduleDrylineSession(payload);
      console.log('Schedule response:', res);

      // Send notification about successful scheduling
      const startTimeFormatted = formatDateTime(startDate);
      const endTimeFormatted = formatDateTime(endDate);
      await sendScheduleNotification(
        'Schedule Created',
        `Drying session scheduled from ${startTimeFormatted} to ${endTimeFormatted}`
      );

      // Reset loading before showing alert so button state updates immediately
      setIsScheduling(false);

      Alert.alert(
        'Scheduled Successfully!',
        `Dryline session scheduled.\nDevice: ${deviceId}\nStarts: ${formatDateTime(startDate)}\nEnds: ${formatDateTime(endDate)}`,
        [{
          text: 'OK',
          onPress: () => {
            // Refresh session status and recent schedules
            checkActiveSession();
            fetchRecentSchedules();
            // Clear inputs
            setStartDateTime('');
            setEndDateTime('');
          },
        }]
      );
    } catch (err) {
      console.error('Schedule error:', err);
      const error = err as ApiError;
      const errorMessage = error.response?.data?.message ||
                          error.response?.data?.error ||
                          error.message ||
                          'Failed to schedule session. Please check your inputs and try again.';
      Alert.alert('Scheduling Error', errorMessage);
    } finally {
      setIsScheduling(false);
    }
  };

  // Load specific schedule details
  const handleLoadSchedule = async (scheduleId: string) => {
    setModalLoading(true);
    setModalSchedule(null);
    setModalVisible(true);
    try {
      const res = await getDrylineSchedule(scheduleId);
      // API may return { success: true, schedule: { ... } } or raw schedule object
      const schedule = res?.schedule ?? res?.data ?? res;

      if (!schedule) {
        setModalVisible(false);
        setModalLoading(false);
        Alert.alert('Not found', 'Schedule not found');
        return;
      }

      // Normalize fields (some backends use startAt/endAt)
      const normalized = {
        id: schedule.id,
        startTime: schedule.startTime || schedule.startAt || schedule.start || null,
        endTime: schedule.endTime || schedule.endAt || schedule.end || null,
        deviceId: schedule.deviceId || schedule.device || null,
        status: schedule.status || null,
        // default to enabled if backend doesn't say
        enableNotifications: schedule.enableNotifications ?? schedule.notifications ?? true,
      } as Schedule;

      // Open modal with schedule details
      setModalSchedule(normalized);
    } catch (err) {
      const error = err as ApiError;
      setModalVisible(false);
      Alert.alert('Error', error.message || 'Failed to load schedule details.');
    } finally {
      setModalLoading(false);
    }
  };

  // Cancel a pending schedule
  const handleCancelSchedule = async (scheduleId: string) => {
    Alert.alert(
      'Cancel Schedule',
      'Are you sure you want to cancel this scheduled session?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: async () => {
            try {
              await cancelDrylineSchedule(scheduleId);

              await sendScheduleNotification(
                'Schedule Cancelled',
                'A scheduled drying session has been cancelled'
              );

              Alert.alert('Schedule Cancelled', 'The scheduled session has been cancelled successfully.');

              // Refresh data
              fetchRecentSchedules();
              checkActiveSession();
            } catch (err) {
              const error = err as ApiError;
              const errorMessage = error.response?.data?.message ||
                                 error.message ||
                                 'Failed to cancel schedule. It may already be active.';
              Alert.alert('Error', errorMessage);
            }
          },
        },
      ]
    );
  };

  // Emergency stop
  const handleEmergencyStop = async () => {
    Alert.alert(
      'Emergency Stop',
      'This will attempt to cancel the current schedule. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Emergency Stop',
          style: 'destructive',
          onPress: async () => {
            const currentScheduleId = deviceStatus?.currentSchedule?.id || session?.id;

            if (!currentScheduleId) {
              Alert.alert('Error', 'No active schedule ID found to cancel');
              return;
            }

            try {
              await cancelDrylineSchedule(currentScheduleId);

              await sendScheduleNotification(
                'Schedule Cancelled',
                'Your drying schedule has been cancelled successfully'
              );

              Alert.alert('Success', 'Schedule cancelled successfully!');

              // Refresh status with delay to allow backend to process
              setTimeout(() => {
                fetchRecentSchedules();
                checkActiveSession();
              }, 2000);
            } catch (err) {
              console.error('Emergency stop error:', err);
              const error = err as ApiError;

              let alertTitle = 'Error';
              let alertMessage = 'Failed to cancel schedule';

              if (error.response?.status === 400) {
                alertTitle = 'Cannot Cancel Active Schedule';
                alertMessage = 'This schedule is currently active and cannot be cancelled through the scheduling system. Try using the cover controls in the Home screen to manually close the cover.';
              } else if (error.response?.status === 404) {
                alertTitle = 'Schedule Not Found';
                alertMessage = 'The schedule was not found. It may have already been completed or cancelled.';
              } else if (error.response?.status === 500) {
                alertTitle = 'Server Error';
                alertMessage = `Unable to cancel schedule: ${error.response?.data?.message || 'Server error occurred'}. Try using the regular cover controls in the Home screen.`;
              } else {
                const errorMessage = error.response?.data?.message ||
                                   error.response?.data?.error ||
                                   error.message ||
                                   'Failed to cancel schedule';
                const statusCode = error.response?.status ? ` (${error.response.status})` : '';
                alertMessage = `${errorMessage}${statusCode}`;
              }

              Alert.alert(alertTitle, alertMessage);

              // Refresh status after error
              setTimeout(() => {
                fetchRecentSchedules();
                checkActiveSession();
              }, 1000);
            }
          },
        },
      ]
    );
  };

  // Delete/cancel a schedule from the recent list (with confirmation)
  const handleDeleteSchedule = async (scheduleId: string) => {
    Alert.alert(
      'Delete Schedule',
      'Are you sure you want to delete this scheduled session?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeletingScheduleId(scheduleId);
              await cancelDrylineSchedule(scheduleId);

              await sendScheduleNotification(
                'Schedule Deleted',
                'A scheduled drying session has been deleted.'
              );

              Alert.alert('Deleted', 'Schedule deleted successfully');

              // Refresh lists and session status
              await fetchRecentSchedules();
              await checkActiveSession();
            } catch (err) {
              console.error('Delete schedule error:', err);
              const error = err as ApiError;
              const errorMessage = error.response?.data?.message || error.message || 'Failed to delete schedule';
              Alert.alert('Error', errorMessage);
            } finally {
              setDeletingScheduleId(null);
            }
          },
        },
      ]
    );
  };

  const renderRecentSchedule = ({ item }: { item: Schedule }) => {
    const startTime = new Date(item.startTime);
    const endTime = new Date(item.endTime);
    const now = new Date();

    const isActive = now >= startTime && now <= endTime;
    const isPending = now < startTime;

    let statusColor = '#666';
    let statusText = 'Completed';

    if (isActive) {
      statusColor = '#4CAF50';
      statusText = 'Active';
    } else if (isPending) {
      statusColor = '#FF9800';
      statusText = 'Pending';
    }

    return (
      <TouchableOpacity
        style={styles.recentScheduleRow}
        onPress={() => handleLoadSchedule(item.id)}
      >
        <View style={styles.scheduleInfo}>
          <Text style={styles.recentScheduleText}>
            {`${formatDateTime(startTime).split(' ')[1]} - ${formatDateTime(endTime).split(' ')[1]}`}
          </Text>
          <Text style={[styles.scheduleStatus, { color: statusColor }]}>
            {statusText}
          </Text>
        </View>
        <View style={styles.recentRowActions}>
          {deletingScheduleId === item.id ? (
            <ActivityIndicator size="small" color="#D32F2F" />
          ) : (
            <TouchableOpacity onPress={() => handleDeleteSchedule(item.id)} style={styles.deleteButton}>
              <Icon name="delete" size={20} color="#D32F2F" />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={() => handleLoadSchedule(item.id)} hitSlop={{ top: 8, left: 8, right: 8, bottom: 8 }}>
            <Icon name="chevron-right" size={24} color="#222" />
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    );
  };

  // Date/time picker handlers
  const onStartInputPress = () => {
    if (isSessionActive) {return;}
    setPickerMode('date');
    try {
      setTempDate(startDateTime ? parseDateTime(startDateTime) : new Date());
    } catch {
      setTempDate(new Date());
    }
    setShowStartPicker(true);
  };

  const onEndInputPress = () => {
    if (isSessionActive) {return;}
    setPickerMode('date');
    try {
      setTempDate(endDateTime ? parseDateTime(endDateTime) : new Date());
    } catch {
      setTempDate(new Date());
    }
    setShowEndPicker(true);
  };

  const onPickerChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (event.type === 'dismissed') {
      setShowStartPicker(false);
      setShowEndPicker(false);
      return;
    }

    if (pickerMode === 'date' && selectedDate) {
      setTempDate(selectedDate);
      setPickerMode('time');
    } else if (pickerMode === 'time' && selectedDate && tempDate) {
      const finalDate = new Date(tempDate);
      finalDate.setHours(selectedDate.getHours());
      finalDate.setMinutes(selectedDate.getMinutes());

      if (showStartPicker) {
        setStartDateTime(formatDateTime(finalDate));
        setShowStartPicker(false);
      } else if (showEndPicker) {
        setEndDateTime(formatDateTime(finalDate));
        setShowEndPicker(false);
      }
      setPickerMode('date');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.currentTime}>{currentTime}</Text>

      <TouchableOpacity
        style={styles.progressRow}
        activeOpacity={0.8}
        onPress={() => {
          if (activeSchedule?.id) {
            handleLoadSchedule(activeSchedule.id);
          }
        }}
      >
        {activeSchedule ? (
          <>
            <Text style={styles.progressLabel}>{`Elapsed: ${getElapsedTime(activeSchedule.startTime, activeSchedule.endTime)}`}</Text>
            <Text style={styles.progressLabel}>{`Remaining: ${remaining !== '--' ? remaining : '--'}`}</Text>
          </>
        ) : (
          <>
            <Text style={styles.progressLabel}>No active session</Text>
            <Text style={styles.progressLabel}>--:--</Text>
          </>
        )}
      </TouchableOpacity>

      <View style={styles.progressBarBg}>
        <View style={[styles.progressBar, { width: `${progress}%` }]} />
      </View>

      <Text style={styles.progressIndicator}>{activeSchedule ? `${Math.round(progress)}% • ${progressIndicator}` : progressIndicator}</Text>

      {/* Schedule Details Modal */}
      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {modalLoading ? (
              <View style={styles.modalLoading}>
                <ActivityIndicator size="large" />
                <Text style={[styles.modalText, styles.modalLoadingText]}>Loading schedule...</Text>
              </View>
            ) : modalSchedule ? (
              <>
                <Text style={styles.modalTitle}>Schedule Details</Text>
                <Text style={styles.modalText}>ID: {modalSchedule.id}</Text>
                <Text style={styles.modalText}>Device: {modalSchedule.deviceId}</Text>
                <Text style={styles.modalText}>Start: {formatDateTime(new Date(modalSchedule.startTime))}</Text>
                <Text style={styles.modalText}>End: {formatDateTime(new Date(modalSchedule.endTime))}</Text>

                <View style={styles.modalRow}>
                  <Text style={styles.modalText}>Notifications</Text>
                  <Switch
                    value={!!modalSchedule.enableNotifications}
                    onValueChange={async (val) => {
                      if (!modalSchedule) { return; }
                      // Optimistic update
                      const prev = modalSchedule.enableNotifications;
                      setModalSchedule({ ...modalSchedule, enableNotifications: val });
                      try {
                        // call API to persist change
                        await updateDrylineSchedule(modalSchedule.id, { enableNotifications: val });
                        // Refresh recent schedules to reflect change
                        fetchRecentSchedules();
                      } catch (err) {
                        console.error('Failed to update schedule notifications:', err);
                        // revert on failure
                        setModalSchedule({ ...modalSchedule, enableNotifications: prev });
                        Alert.alert('Error', 'Failed to update notification setting.');
                      }
                    }}
                  />
                </View>

                <View style={styles.modalActions}>
                  <Button mode="outlined" onPress={() => setModalVisible(false)}>Close</Button>
                  <Button
                    mode="contained"
                    onPress={async () => {
                      // If the schedule is pending, allow cancel
                      try {
                        setModalVisible(false);
                        await handleCancelSchedule(modalSchedule.id);
                      } catch (e) {
                        // error handled in handler
                      }
                    }}
                    style={styles.modalCancelBtn}
                    disabled={!modalSchedule}
                  >
                    Cancel Schedule
                  </Button>
                </View>
              </>
            ) : (
              <Text style={styles.modalText}>No schedule data</Text>
            )}
          </View>
        </View>
      </Modal>

      <View style={styles.autoRow}>
        <Text style={[
          styles.autoLabel,
          isSessionActive && styles.disabledText,
        ]}>
          Notify if rain detected
        </Text>
        <Switch
          value={autoClose}
          onValueChange={setAutoClose}
          thumbColor={autoClose ? '#2196F3' : '#f4f3f4'}
          trackColor={{ false: '#ccc', true: '#BBDEFB' }}
          disabled={isSessionActive}
        />
      </View>

      <Text style={styles.sectionTitle}>Custom Schedule</Text>

      <TextInput
        label="Start Date & Time"
        value={startDateTime}
        placeholder="YYYY-MM-DD HH:mm"
        style={[
          styles.dateInput,
          isSessionActive && styles.disabledInput,
        ]}
        mode="outlined"
        left={<TextInput.Icon icon="calendar" />}
        onFocus={onStartInputPress}
        onPressIn={onStartInputPress}
        showSoftInputOnFocus={false}
        disabled={isSessionActive}
        editable={!isSessionActive}
      />

      <TextInput
        label="End Date & Time"
        value={endDateTime}
        placeholder="YYYY-MM-DD HH:mm"
        style={[
          styles.dateInput,
          isSessionActive && styles.disabledInput,
        ]}
        mode="outlined"
        left={<TextInput.Icon icon="calendar" />}
        onFocus={onEndInputPress}
        onPressIn={onEndInputPress}
        showSoftInputOnFocus={false}
        disabled={isSessionActive}
        editable={!isSessionActive}
      />

      {showStartPicker && (
        <DateTimePicker
          value={tempDate || new Date()}
          mode={pickerMode as any}
          is24Hour={true}
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={onPickerChange}
        />
      )}
      {showEndPicker && (
        <DateTimePicker
          value={tempDate || new Date()}
          mode={pickerMode as any}
          is24Hour={true}
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={onPickerChange}
        />
      )}

      <Button
        mode="contained"
        style={[
          styles.scheduleBtn,
          isSessionActive && styles.disabledButton,
        ]}
        labelStyle={styles.buttonLabel}
        onPress={handleSchedule}
        disabled={isSessionActive}
      >
        Schedule Custom Time
      </Button>

      <Button
        mode="contained"
        style={[
          styles.emergencyButton,
          !hasScheduleToCancel && styles.disabledButton,
        ]}
        labelStyle={[styles.buttonLabel, hasScheduleToCancel ? styles.emergencyButtonLabel : styles.disabledButtonLabel]}
        onPress={handleEmergencyStop}
        disabled={!hasScheduleToCancel}
      >
        Cancel Schedule
      </Button>

      <Text style={styles.recentTitle}>Recent Schedules</Text>
      <FlatList
        data={recentSchedules}
        renderItem={renderRecentSchedule}
        keyExtractor={(item) => item.id}
        style={styles.recentList}
        refreshing={loadingRecent}
        onRefresh={fetchRecentSchedules}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {loadingRecent ? 'Loading...' : 'No recent schedules found'}
          </Text>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 8,
    marginTop: 40,
  },
  currentTime: {
    textAlign: 'center',
    color: '#90A4AE',
    marginBottom: 8,
    marginTop: 4,
    fontSize: 16,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  progressLabel: {
    color: '#222',
    fontSize: 13,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#E0E0E0',
    borderRadius: 3,
    marginBottom: 8,
    overflow: 'hidden',
  },
  progressBar: {
    height: 6,
    backgroundColor: '#222',
    borderRadius: 3,
  },
  progressIndicator: {
    textAlign: 'center',
    color: '#666',
    fontSize: 14,
    marginBottom: 16,
    fontStyle: 'italic',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
    marginTop: 16,
    color: '#222',
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  scheduleOption: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    borderRadius: 18,
    paddingVertical: 14,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  scheduleOptionSelected: {
    backgroundColor: '#E3F2FD',
  },
  disabledOption: {
    backgroundColor: '#E8E8E8',
    opacity: 0.5,
  },
  scheduleOptionText: {
    fontSize: 16,
    color: '#222',
    fontWeight: '500',
  },
  quickScheduleBtn: {
    borderRadius: 20,
    marginBottom: 16,
    backgroundColor: '#4CAF50',
    height: 48,
    justifyContent: 'center',
  },
  dateInput: {
    marginBottom: 20,
    borderRadius: 25,
    elevation: 3,
    backgroundColor: '#fff',
  },
  disabledInput: {
    backgroundColor: '#f5f5f5',
    opacity: 0.6,
  },
  autoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    marginTop: 4,
    justifyContent: 'space-between',
  },
  autoLabel: {
    fontSize: 15,
    color: '#222',
  },
  disabledText: {
    color: '#999',
  },
  scheduleBtn: {
    borderRadius: 20,
    marginBottom: 12,
    marginTop: 2,
    backgroundColor: '#2196F3',
    height: 48,
    justifyContent: 'center',
  },
  disabledButton: {
    backgroundColor: '#E0E0E0',
    borderColor: '#E0E0E0',
  },
  buttonLabel: {
    fontSize: 16,
    color: '#fff',
    fontWeight: 'bold',
  },
  emergencyButton: {
    borderRadius: 20,
    marginBottom: 12,
    backgroundColor: '#D32F2F',
    height: 48,
    justifyContent: 'center',
  },
  emergencyButtonLabel: {
    color: '#fff',
    fontWeight: 'bold',
  },
  disabledButtonLabel: {
    color: '#ccc',
  },
  recentTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
    marginTop: 8,
    color: '#222',
  },
  recentList: {
    marginBottom: 8,
  },
  recentScheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  scheduleInfo: {
    flexDirection: 'column',
  },
  recentRowActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deleteButton: {
    padding: 6,
    marginRight: 8,
  },
  recentScheduleText: {
    fontSize: 15,
    color: '#222',
    marginBottom: 2,
  },
  scheduleStatus: {
    fontSize: 12,
    fontWeight: '500',
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    marginTop: 20,
    fontStyle: 'italic',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#222',
  },
  modalText: {
    fontSize: 14,
    color: '#444',
    marginBottom: 6,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  modalCancelBtn: {
    backgroundColor: '#D32F2F',
  },
  modalLoading: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  modalLoadingText: {
    marginTop: 12,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
});

export default ScheduleScreen;
