/**
 * Notification Service
 *
 * Centralized service for handling all notification-related operations including:
 * - Channel management
 * - Notification display
 * - Badge management
 * - Deep linking
 * - Action handling
 */

import notifee, {
  AndroidImportance,
  AndroidStyle,
  AndroidCategory,
  EventType,
  Event,
} from '@notifee/react-native';
import { Platform } from 'react-native';

// Notification channel IDs
export const NOTIFICATION_CHANNELS = {
  ALERTS: 'alerts',
  UPDATES: 'updates',
  SCHEDULES: 'schedules',
  SYSTEM: 'system',
} as const;

// Notification categories matching app notification types
export const NOTIFICATION_TYPES = {
  RAIN: 'rain',
  HUMIDITY: 'humidity',
  COVER: 'cover',
  ERROR: 'error',
  SCHEDULE: 'schedule',
  SYSTEM: 'system',
} as const;

export type NotificationChannelId = typeof NOTIFICATION_CHANNELS[keyof typeof NOTIFICATION_CHANNELS];
export type NotificationType = typeof NOTIFICATION_TYPES[keyof typeof NOTIFICATION_TYPES];

interface NotificationPayload {
  title: string;
  body: string;
  data?: Record<string, any>;
  type?: NotificationType;
}

/**
 * Initialize notification channels for Android
 * Should be called once during app initialization
 */
export const initializeNotificationChannels = async (): Promise<void> => {
  if (Platform.OS !== 'android') {
    return;
  }

  try {
    // Alerts Channel - High priority notifications (rain, errors)
    await notifee.createChannel({
      id: NOTIFICATION_CHANNELS.ALERTS,
      name: 'Critical Alerts',
      description: 'Important alerts requiring immediate attention',
      importance: AndroidImportance.HIGH,
      sound: 'default',
      vibration: true,
      vibrationPattern: [300, 500],
      badge: true,
    });

    // Updates Channel - Normal priority (humidity, cover status)
    await notifee.createChannel({
      id: NOTIFICATION_CHANNELS.UPDATES,
      name: 'Status Updates',
      description: 'System and device status updates',
      importance: AndroidImportance.DEFAULT,
      sound: 'default',
      vibration: true,
      vibrationPattern: [200, 300],
      badge: true,
    });

    // Schedules Channel - Medium priority
    await notifee.createChannel({
      id: NOTIFICATION_CHANNELS.SCHEDULES,
      name: 'Schedule Notifications',
      description: 'Scheduled task reminders and updates',
      importance: AndroidImportance.DEFAULT,
      sound: 'default',
      vibration: false,
      badge: true,
    });

    // System Channel - Low priority
    await notifee.createChannel({
      id: NOTIFICATION_CHANNELS.SYSTEM,
      name: 'System Messages',
      description: 'General system messages and information',
      importance: AndroidImportance.LOW,
      sound: 'default',
      vibration: false,
      badge: false,
    });

    console.log('[NotificationService] Channels initialized successfully');
  } catch (error) {
    console.error('[NotificationService] Failed to initialize channels:', error);
    throw error;
  }
};

/**
 * Get appropriate channel for notification type
 */
const getChannelForType = (type?: NotificationType): NotificationChannelId => {
  switch (type) {
    case NOTIFICATION_TYPES.RAIN:
    case NOTIFICATION_TYPES.ERROR:
      return NOTIFICATION_CHANNELS.ALERTS;
    case NOTIFICATION_TYPES.HUMIDITY:
    case NOTIFICATION_TYPES.COVER:
      return NOTIFICATION_CHANNELS.UPDATES;
    case NOTIFICATION_TYPES.SCHEDULE:
      return NOTIFICATION_CHANNELS.SCHEDULES;
    case NOTIFICATION_TYPES.SYSTEM:
    default:
      return NOTIFICATION_CHANNELS.SYSTEM;
  }
};

/**
 * Get Android category for notification type
 */
const getCategoryForType = (type?: NotificationType): AndroidCategory => {
  switch (type) {
    case NOTIFICATION_TYPES.ERROR:
      return AndroidCategory.ERROR;
    case NOTIFICATION_TYPES.SCHEDULE:
      return AndroidCategory.ALARM;
    case NOTIFICATION_TYPES.RAIN:
    case NOTIFICATION_TYPES.HUMIDITY:
    case NOTIFICATION_TYPES.COVER:
      return AndroidCategory.STATUS;
    default:
      return AndroidCategory.MESSAGE;
  }
};

/**
 * Display a notification
 * Handles both foreground and background notifications
 */
export const displayNotification = async (
  payload: NotificationPayload
): Promise<string | undefined> => {
  try {
    const { title, body, data, type } = payload;
    const channelId = getChannelForType(type);
    const category = getCategoryForType(type);

    const notificationId = await notifee.displayNotification({
      title,
      body,
      data: {
        ...data,
        type,
        timestamp: new Date().toISOString(),
      },
      android: {
        channelId,
        category,
        importance: channelId === NOTIFICATION_CHANNELS.ALERTS
          ? AndroidImportance.HIGH
          : AndroidImportance.DEFAULT,
        pressAction: {
          id: 'default',
          launchActivity: 'default',
        },
        sound: 'default',
        smallIcon: 'ic_launcher',
        color: getColorForType(type),
        showTimestamp: true,
        badge: true,
        // Add action buttons for certain notification types
        actions: getActionsForType(type),
      },
      ios: {
        sound: 'default',
        categoryId: type || 'default',
        foregroundPresentationOptions: {
          alert: true,
          badge: true,
          sound: true,
        },
      },
    });

    console.log(`[NotificationService] Displayed notification: ${notificationId}`);
    return notificationId;
  } catch (error) {
    console.error('[NotificationService] Failed to display notification:', error);
    return undefined;
  }
};

/**
 * Get notification color based on type
 */
const getColorForType = (type?: NotificationType): string => {
  switch (type) {
    case NOTIFICATION_TYPES.RAIN:
      return '#01579B'; // Blue
    case NOTIFICATION_TYPES.HUMIDITY:
      return '#0288D1'; // Light Blue
    case NOTIFICATION_TYPES.COVER:
      return '#2E7D32'; // Green
    case NOTIFICATION_TYPES.ERROR:
      return '#C62828'; // Red
    case NOTIFICATION_TYPES.SCHEDULE:
      return '#EF6C00'; // Orange
    default:
      return '#616161'; // Gray
  }
};

/**
 * Get notification actions based on type
 */
const getActionsForType = (type?: NotificationType) => {
  switch (type) {
    case NOTIFICATION_TYPES.RAIN:
    case NOTIFICATION_TYPES.HUMIDITY:
      return [
        {
          title: 'View Details',
          pressAction: { id: 'view_details' },
        },
        {
          title: 'Dismiss',
          pressAction: { id: 'dismiss' },
        },
      ];
    case NOTIFICATION_TYPES.SCHEDULE:
      return [
        {
          title: 'View Schedule',
          pressAction: { id: 'view_schedule' },
        },
        {
          title: 'Snooze',
          pressAction: { id: 'snooze' },
        },
      ];
    case NOTIFICATION_TYPES.ERROR:
      return [
        {
          title: 'View Error',
          pressAction: { id: 'view_error' },
        },
      ];
    default:
      return undefined;
  }
};

/**
 * Cancel a specific notification
 */
export const cancelNotification = async (notificationId: string): Promise<void> => {
  try {
    await notifee.cancelNotification(notificationId);
    console.log(`[NotificationService] Cancelled notification: ${notificationId}`);
  } catch (error) {
    console.error('[NotificationService] Failed to cancel notification:', error);
  }
};

/**
 * Cancel all notifications
 */
export const cancelAllNotifications = async (): Promise<void> => {
  try {
    await notifee.cancelAllNotifications();
    console.log('[NotificationService] Cancelled all notifications');
  } catch (error) {
    console.error('[NotificationService] Failed to cancel all notifications:', error);
  }
};

/**
 * Get badge count
 */
export const getBadgeCount = async (): Promise<number> => {
  try {
    return await notifee.getBadgeCount();
  } catch (error) {
    console.error('[NotificationService] Failed to get badge count:', error);
    return 0;
  }
};

/**
 * Set badge count
 */
export const setBadgeCount = async (count: number): Promise<void> => {
  try {
    await notifee.setBadgeCount(count);
    console.log(`[NotificationService] Set badge count to: ${count}`);
  } catch (error) {
    console.error('[NotificationService] Failed to set badge count:', error);
  }
};

/**
 * Increment badge count
 */
export const incrementBadgeCount = async (): Promise<void> => {
  try {
    const currentCount = await getBadgeCount();
    await setBadgeCount(currentCount + 1);
  } catch (error) {
    console.error('[NotificationService] Failed to increment badge count:', error);
  }
};

/**
 * Decrement badge count
 */
export const decrementBadgeCount = async (): Promise<void> => {
  try {
    const currentCount = await getBadgeCount();
    if (currentCount > 0) {
      await setBadgeCount(currentCount - 1);
    }
  } catch (error) {
    console.error('[NotificationService] Failed to decrement badge count:', error);
  }
};

/**
 * Clear badge count
 */
export const clearBadgeCount = async (): Promise<void> => {
  try {
    await setBadgeCount(0);
    console.log('[NotificationService] Cleared badge count');
  } catch (error) {
    console.error('[NotificationService] Failed to clear badge count:', error);
  }
};

/**
 * Handle notification press event
 * Returns the action ID and notification data for navigation
 */
export const handleNotificationPress = (event: Event): {
  actionId: string;
  data: Record<string, any>;
} | null => {
  try {
    if (event.type === EventType.PRESS) {
      const actionId = event.detail.pressAction?.id || 'default';
      const data = event.detail.notification?.data || {};

      console.log(`[NotificationService] Notification pressed - Action: ${actionId}`, data);

      return { actionId, data };
    }
    return null;
  } catch (error) {
    console.error('[NotificationService] Failed to handle notification press:', error);
    return null;
  }
};

/**
 * Request notification permissions
 * Returns true if granted
 */
export const requestNotificationPermission = async (): Promise<boolean> => {
  try {
    const settings = await notifee.requestPermission();
    const granted = settings.authorizationStatus >= 1; // AUTHORIZED or PROVISIONAL

    console.log(`[NotificationService] Permission ${granted ? 'granted' : 'denied'}`);
    return granted;
  } catch (error) {
    console.error('[NotificationService] Failed to request permission:', error);
    return false;
  }
};

/**
 * Check if notification permissions are granted
 */
export const checkNotificationPermission = async (): Promise<boolean> => {
  try {
    const settings = await notifee.getNotificationSettings();
    return settings.authorizationStatus >= 1;
  } catch (error) {
    console.error('[NotificationService] Failed to check permission:', error);
    return false;
  }
};

/**
 * Open notification settings
 */
export const openNotificationSettings = async (): Promise<void> => {
  try {
    await notifee.openNotificationSettings();
  } catch (error) {
    console.error('[NotificationService] Failed to open notification settings:', error);
  }
};
