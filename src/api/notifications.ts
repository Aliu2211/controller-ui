// src/api/notifications.ts
import axios from 'axios';

// Create a separate axios instance for the notification server
const notificationClient = axios.create({
  baseURL: 'https://controller-be.onrender.com',
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface RegisterDevicePayload {
  token: string;
}

export interface SendNotificationPayload {
  token: string;
  title: string;
  body: string;
}

// Register a device FCM token
export const registerDevice = async (payload: RegisterDevicePayload) => {
  const res = await notificationClient.post('/register-device', payload);
  return res.data;
};

// Send notification to a single device
export const sendNotification = async (payload: SendNotificationPayload) => {
  const res = await notificationClient.post('/send-notification', payload);
  return res.data;
};

// Health check
export const checkNotificationServerHealth = async () => {
  const res = await notificationClient.get('/');
  return res.data;
};
