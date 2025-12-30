// src/utils/fcmUtils.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { registerDevice } from '../api/notifications';
import messaging from '@react-native-firebase/messaging';

const FCM_TOKEN_KEY = 'fcm_token';

export const saveFcmToken = async (token: string) => {
  try {
    await AsyncStorage.setItem(FCM_TOKEN_KEY, token);
    console.log('FCM token saved to storage');
  } catch (error) {
    console.error('Error saving FCM token:', error);
  }
};

export const getFcmToken = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(FCM_TOKEN_KEY);
  } catch (error) {
    console.error('Error getting FCM token:', error);
    return null;
  }
};

export const registerFcmToken = async (token: string) => {
  // Retry registration on transient errors with exponential backoff
  const maxAttempts = 3;
  const baseDelayMs = 500; // initial delay

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await registerDevice({ token });
      await saveFcmToken(token);
      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.log('FCM token registered successfully');
      }
      return true;
    } catch (error: any) {
      // If it's the last attempt, log and return false
      const shouldRetry = attempt < maxAttempts;

      if (typeof __DEV__ !== 'undefined' && __DEV__) {
        console.error(`Error registering FCM token (attempt ${attempt}):`, error?.message || error);
      }

      if (!shouldRetry) {
        return false;
      }

      // Exponential backoff with jitter
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      const jitter = Math.floor(Math.random() * 300);
      await new Promise((res) => setTimeout(res, delay + jitter));
    }
  }

  return false;
};

export const clearFcmToken = async () => {
  try {
    await AsyncStorage.removeItem(FCM_TOKEN_KEY);
    console.log('FCM token cleared');
  } catch (error) {
    console.error('Error clearing FCM token:', error);
  }
};

// Obtain token from Firebase Messaging and register it with backend
export const obtainAndRegisterFcmToken = async () => {
  try {
    const token = await messaging().getToken();
  if (!token) { return { success: false, token: null }; }

    const success = await registerFcmToken(token);
    return { success, token };
  } catch (error) {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      console.error('Error obtaining/registering FCM token:', error);
    }
    return { success: false, token: null };
  }
};
