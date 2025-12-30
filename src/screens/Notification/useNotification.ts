/**
 * Notification Hook
 *
 * Centralized hook for managing Firebase Cloud Messaging (FCM) integration
 * and notification lifecycle events. Delegates notification display and
 * management to the NotificationService for separation of concerns.
 */

import { Alert, Platform } from 'react-native';
import { useEffect, useState, useCallback } from 'react';
import messaging, { FirebaseMessagingTypes } from '@react-native-firebase/messaging';
import inAppMessaging from '@react-native-firebase/in-app-messaging';
import notifee, { EventType } from '@notifee/react-native';
import { getFcmToken, registerFcmToken, obtainAndRegisterFcmToken } from '../../utils/fcmUtils';
import { useNotifications } from '../../hooks/useNotifications';
import * as NotificationService from '../../services/notificationService';

type RegistrationState = 'idle' | 'registering' | 'registered' | 'failed';

/**
 * Request notification permissions with proper error handling
 */
const requestNotificationPermission = async (): Promise<boolean> => {
    try {
        // Use Notifee's built-in permission request which handles both Android 13+ and iOS
        const granted = await NotificationService.requestNotificationPermission();

        if (!granted) {
            console.warn('[useNotification] Notification permission denied');
        }

        return granted;
    } catch (error) {
        console.error('[useNotification] Error requesting notification permission:', error);
        return false;
    }
};

/**
 * Process and add notification to in-app notification list
 */
const processNotification = (
    remoteMessage: FirebaseMessagingTypes.RemoteMessage,
    addNotification: (notification: any) => void
): void => {
    if (!remoteMessage.notification) {
        console.warn('[useNotification] Received message without notification payload');
        return;
    }

    const notificationType = typeof remoteMessage.data?.type === 'string'
        ? remoteMessage.data.type
        : 'cover';

    const notificationTitle = remoteMessage.notification.title || 'Notification';
    const notificationBody = remoteMessage.notification.body || '';

    // Add to in-app notifications list
    addNotification({
        type: notificationType,
        title: notificationTitle,
        message: notificationBody,
        timestamp: new Date(),
        read: false,
    });
};

export const useNotification = () => {
    const [_initializing, setInitializing] = useState(true);
    const [registrationState, setRegistrationState] = useState<RegistrationState>('idle');
    const { addNotification } = useNotifications();

    /**
     * Register FCM token with backend
     */
    const registerToken = useCallback(async () => {
        setRegistrationState('registering');
        try {
            // Check if token is already stored
            const savedToken = await getFcmToken();

            if (!savedToken) {
                // Obtain new token and register with backend
                const { success } = await obtainAndRegisterFcmToken();

                if (success) {
                    setRegistrationState('registered');
                    if (__DEV__) {
                        console.log('[useNotification] FCM token registered successfully');
                    }
                } else {
                    setRegistrationState('failed');
                    console.error('[useNotification] Failed to register FCM token');
                    Alert.alert(
                        'Notification Registration Failed',
                        'Unable to register for push notifications. Please check your connection and try again.'
                    );
                }
            } else {
                if (__DEV__) {
                    console.log('[useNotification] Using existing FCM token');
                }
                setRegistrationState('registered');
            }
        } catch (error) {
            setRegistrationState('failed');
            console.error('[useNotification] Error registering FCM token:', error);
        }
    }, []);

    /**
     * Handle foreground notification
     */
    const handleForegroundMessage = useCallback(
        async (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
            console.log('[useNotification] Received foreground message:', remoteMessage);

            if (remoteMessage.notification) {
                const notificationType = (remoteMessage.data?.type as string) || 'system';
                const notificationTitle = remoteMessage.notification.title || 'Notification';
                const notificationBody = remoteMessage.notification.body || '';

                // Display notification using NotificationService
                await NotificationService.displayNotification({
                    title: notificationTitle,
                    body: notificationBody,
                    data: remoteMessage.data,
                    type: notificationType as NotificationService.NotificationType,
                });

                // Increment badge count
                await NotificationService.incrementBadgeCount();

                // Add to in-app notifications list
                processNotification(remoteMessage, addNotification);
            }
        },
        [addNotification]
    );

    /**
     * Handle notification press event
     */
    const handleNotificationPress = useCallback(async (event: any) => {
        const result = NotificationService.handleNotificationPress(event);

        if (result) {
            const { actionId, data } = result;

            // Handle different action IDs
            switch (actionId) {
                case 'view_details':
                    console.log('[useNotification] View details action pressed', data);
                    // Navigate to details screen based on notification type
                    break;
                case 'view_schedule':
                    console.log('[useNotification] View schedule action pressed', data);
                    // Navigate to schedule screen
                    break;
                case 'view_error':
                    console.log('[useNotification] View error action pressed', data);
                    // Navigate to error details
                    break;
                case 'dismiss':
                    console.log('[useNotification] Dismiss action pressed');
                    // Just dismiss - no action needed
                    break;
                case 'snooze':
                    console.log('[useNotification] Snooze action pressed', data);
                    // Implement snooze logic
                    break;
                default:
                    console.log('[useNotification] Default press action', data);
                    // Navigate to notifications screen or home
                    break;
            }

            // Decrement badge when notification is interacted with
            await NotificationService.decrementBadgeCount();
        }
    }, []);

    useEffect(() => {
        let unsubscribeTokenRefresh: (() => void) | undefined;
        let unsubscribeForegroundMessage: (() => void) | undefined;
        let unsubscribeNotificationOpened: (() => void) | undefined;
        let unsubscribeNotifeeEvents: (() => void) | undefined;

        const setupNotifications = async () => {
            try {
                // Initialize notification channels
                await NotificationService.initializeNotificationChannels();

                // Request notification permission
                const permissionGranted = await requestNotificationPermission();

                if (permissionGranted) {
                    // Register token with backend
                    await registerToken();

                    // Log token for debugging
                    if (__DEV__) {
                        try {
                            const current = await getFcmToken();
                            if (current) {
                                console.log('[useNotification] FCM token (from storage):', current);
                            } else {
                                const token = await messaging().getToken();
                                console.log('[useNotification] FCM token (fresh):', token);
                            }
                        } catch (err) {
                            console.error('[useNotification] Error fetching FCM token:', err);
                        }
                    }
                } else {
                    // Permission denied — inform user
                    const settingsMessage = Platform.OS === 'ios'
                        ? 'Open Settings → Controller → Notifications and allow Alerts.'
                        : 'Open Settings → Apps → Controller → Notifications and enable them.';

                    Alert.alert(
                        'Push Notifications Disabled',
                        `Push notifications are disabled. To enable them: ${settingsMessage}`,
                        [
                            { text: 'Cancel', style: 'cancel' },
                            {
                                text: 'Open Settings',
                                onPress: () => NotificationService.openNotificationSettings(),
                            },
                        ]
                    );
                }

                // Set up Notifee event listeners for notification interactions
                unsubscribeNotifeeEvents = notifee.onForegroundEvent(handleNotificationPress);

                // Also handle background events
                notifee.onBackgroundEvent(async (event) => {
                    console.log('[useNotification] Background event:', event);
                    const result = NotificationService.handleNotificationPress(event);
                    if (result) {
                        await NotificationService.decrementBadgeCount();
                    }
                });

                // Listen for FCM token refresh
                unsubscribeTokenRefresh = messaging().onTokenRefresh(async (token) => {
                    if (__DEV__) {
                        console.log('[useNotification] FCM token refreshed:', token);
                    }
                    await registerFcmToken(token);
                });

                // Set up foreground message handler
                unsubscribeForegroundMessage = messaging().onMessage(handleForegroundMessage);

                // Check if app was opened from a notification when app was closed
                const initialNotification = await messaging().getInitialNotification();
                if (initialNotification) {
                    console.log('[useNotification] App opened from quit state:', initialNotification);
                    processNotification(initialNotification, addNotification);
                }

                // Handle notification opened when app is in background
                unsubscribeNotificationOpened = messaging().onNotificationOpenedApp(
                    (remoteMessage) => {
                        console.log('[useNotification] Notification opened from background:', remoteMessage);
                        processNotification(remoteMessage, addNotification);
                        NotificationService.decrementBadgeCount();
                    }
                );

                // Trigger Firebase In-App Messaging event
                try {
                    await inAppMessaging().triggerEvent('app_open');
                } catch (error) {
                    console.warn('[useNotification] Failed to trigger in-app messaging event:', error);
                }

                setInitializing(false);
            } catch (error) {
                console.error('[useNotification] Failed to setup notifications:', error);
                setInitializing(false);
            }
        };

        setupNotifications();

        // Cleanup listeners on unmount
        return () => {
            unsubscribeTokenRefresh?.();
            unsubscribeForegroundMessage?.();
            unsubscribeNotificationOpened?.();
            unsubscribeNotifeeEvents?.();
        };
    }, [addNotification, handleForegroundMessage, handleNotificationPress, registerToken]);

    return {
        registerToken,
        registrationState,
    };
};
