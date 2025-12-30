import React, { useState, useEffect, useCallback, createContext, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const NOTIFICATIONS_STORAGE_KEY = 'app_notifications';

export interface Notification {
  id: string;
  type: 'rain' | 'humidity' | 'cover' | 'error' | string;
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
}

// Helper to parse stored notifications
const parseStoredNotifications = (data: string | null): Notification[] => {
  if (!data) {return [];}
  try {
    const parsed = JSON.parse(data);
    // Convert string timestamps back to Date objects
    return parsed.map((notification: any) => ({
      ...notification,
      timestamp: new Date(notification.timestamp),
    }));
  } catch (e) {
    console.error('Error parsing stored notifications:', e);
    return [];
  }
};

// Sample notifications as fallback
const INITIAL_NOTIFICATIONS: Notification[] = [
  {
    id: '1',
    type: 'cover',
    title: 'Welcome',
    message: 'Welcome to the Controller app. You will receive notifications here.',
    timestamp: new Date(),
    read: false,
  },
];

export type NotificationsContextType = {
  notifications: Notification[];
  loading: boolean;
  error: string | null;
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  deleteNotification: (id: string) => void;
  clearAll: () => void;
  addNotification: (notification: Omit<Notification, 'id'>) => Notification;
  refresh: () => Promise<void>;
};

const NotificationsContext = createContext<NotificationsContextType | undefined>(undefined);

export const NotificationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load notifications from storage on initial render
  useEffect(() => {
    const loadNotifications = async () => {
      try {
        const storedNotifications = await AsyncStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
        if (storedNotifications) {
          setNotifications(parseStoredNotifications(storedNotifications));
        } else {
          // If no notifications stored yet, use initial notification
          setNotifications(INITIAL_NOTIFICATIONS);
          // Save initial notifications to storage
          await AsyncStorage.setItem(
            NOTIFICATIONS_STORAGE_KEY,
            JSON.stringify(INITIAL_NOTIFICATIONS)
          );
        }
      } catch (err) {
        console.error('Error loading notifications:', err);
        setError('Failed to load notifications');
      } finally {
        setLoading(false);
      }
    };

    loadNotifications();
  }, []);

  // Save notifications to storage whenever they change
  useEffect(() => {
    const saveNotifications = async () => {
      try {
        await AsyncStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(notifications));
      } catch (err) {
        console.error('Error saving notifications:', err);
      }
    };

    if (!loading) {
      saveNotifications();
    }
  }, [notifications, loading]);

  const markAsRead = useCallback((id: string) => {
    setNotifications(prev =>
      prev.map(notification =>
        notification.id === id ? { ...notification, read: true } : notification
      )
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    setNotifications(prev =>
      prev.map(notification => ({ ...notification, read: true }))
    );
  }, []);

  const deleteNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(notification => notification.id !== id));
  }, []);

  const clearAll = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(NOTIFICATIONS_STORAGE_KEY);
      setNotifications([]);
    } catch (err) {
      console.error('Error clearing notifications:', err);
      setError('Failed to clear notifications');
    }
  }, []);

  const addNotification = useCallback((notification: Omit<Notification, 'id'>) => {
    const newNotification: Notification = {
      ...notification,
      id: Date.now().toString(),
    };

    // Add to state
    setNotifications(prev => [newNotification, ...prev]);

    // Log for debugging
    console.log('Added new notification:', newNotification);

    return newNotification;
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const storedNotifications = await AsyncStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
      setNotifications(parseStoredNotifications(storedNotifications));
      setLoading(false);
    } catch (err) {
      console.error('Error refreshing notifications:', err);
      setError('Failed to refresh notifications');
      setLoading(false);
    }
  }, []);

  const unreadCount = notifications.filter(n => !n.read).length;

  const value: NotificationsContextType = {
    notifications,
    loading,
    error,
    unreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAll,
    addNotification,
    refresh,
  };

  return (
    <NotificationsContext.Provider value={value}>
      {children}
    </NotificationsContext.Provider>
  );
};

export const useNotifications = (): NotificationsContextType => {
  const ctx = useContext(NotificationsContext);
  if (!ctx) {
    throw new Error('useNotifications must be used within a NotificationsProvider');
  }
  return ctx;
};
