import { Notification } from '../hooks/useNotifications';

export interface NotificationGroup {
  date: string;
  notifications: Notification[];
}

// Ensure date is properly handled when coming from storage
export const ensureDateObject = (notification: any): Notification => {
  return {
    ...notification,
    timestamp: notification.timestamp instanceof Date
      ? notification.timestamp
      : new Date(notification.timestamp),
  };
};

export const groupNotificationsByDate = (notifications: Notification[]): NotificationGroup[] => {
  if (!notifications || notifications.length === 0) {
    return [];
  }

  const groups: { [key: string]: Notification[] } = {};
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  notifications.forEach(notification => {
    // Ensure notification.timestamp is a Date object
    const notificationDate = notification.timestamp instanceof Date
      ? notification.timestamp
      : new Date(notification.timestamp);

    // Skip invalid dates
    if (isNaN(notificationDate.getTime())) {
      console.warn('Invalid date encountered:', notification);
      return;
    }

    let dateKey: string;

    if (isSameDay(notificationDate, today)) {
      dateKey = 'Today';
    } else if (isSameDay(notificationDate, yesterday)) {
      dateKey = 'Yesterday';
    } else {
      dateKey = notificationDate.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      });
    }

    if (!groups[dateKey]) {
      groups[dateKey] = [];
    }
    groups[dateKey].push({
      ...notification,
      timestamp: notificationDate, // Ensure it's a Date object
    });
  });

  // Convert to array and sort by date (most recent first)
  const sortedGroups = Object.entries(groups)
    .map(([date, notificationList]) => ({
      date,
      notifications: notificationList.sort((a, b) => {
        const aTime = a.timestamp instanceof Date ? a.timestamp.getTime() : new Date(a.timestamp).getTime();
        const bTime = b.timestamp instanceof Date ? b.timestamp.getTime() : new Date(b.timestamp).getTime();
        return bTime - aTime;
      }),
    }))
    .sort((a, b) => {
      // Custom sort to put Today first, Yesterday second, then chronologically
      if (a.date === 'Today') {
        return -1;
      }
      if (b.date === 'Today') {
        return 1;
      }
      if (a.date === 'Yesterday') {
        return -1;
      }
      if (b.date === 'Yesterday') {
        return 1;
      }

      // For other dates, sort by the actual date of the first notification in each group
      const aDate = a.notifications[0].timestamp instanceof Date
        ? a.notifications[0].timestamp
        : new Date(a.notifications[0].timestamp);
      const bDate = b.notifications[0].timestamp instanceof Date
        ? b.notifications[0].timestamp
        : new Date(b.notifications[0].timestamp);

      return bDate.getTime() - aDate.getTime();
    });

  return sortedGroups;
};

export const formatNotificationTime = (timestamp: Date | string | number): string => {
  try {
    const now = new Date();
    const notificationDate = timestamp instanceof Date ? timestamp : new Date(timestamp);

    // Check for invalid date
    if (isNaN(notificationDate.getTime())) {
      return 'Unknown time';
    }

    const diff = now.getTime() - notificationDate.getTime();
    const minutes = Math.floor(diff / (1000 * 60));
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (minutes < 1) {
      return 'Just now';
    } else if (minutes < 60) {
      return `${minutes} min ago`;
    } else if (hours < 24) {
      return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    } else if (days < 7) {
      return `${days} day${days > 1 ? 's' : ''} ago`;
    } else {
      return notificationDate.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      });
    }
  } catch (error) {
    console.error('Error formatting notification time:', error);
    return 'Unknown time';
  }
};

export const getNotificationTypeColor = (type: string): string => {
  switch (type) {
    case 'rain':
      return '#2196F3';
    case 'humidity':
      return '#00BCD4';
    case 'cover':
      return '#4CAF50';
    case 'error':
      return '#F44336';
    default:
      return '#9E9E9E';
  }
};

export const getNotificationIcon = (type: string): string => {
  switch (type) {
    case 'rain':
      return 'water-drop';
    case 'humidity':
      return 'opacity';
    case 'cover':
      return 'shield';
    case 'error':
      return 'error-outline';
    default:
      return 'notifications';
  }
};

// Helper function to check if two dates are the same day
const isSameDay = (date1: Date, date2: Date): boolean => {
  return date1.getDate() === date2.getDate() &&
         date1.getMonth() === date2.getMonth() &&
         date1.getFullYear() === date2.getFullYear();
};
