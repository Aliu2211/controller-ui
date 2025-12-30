# Notification System Documentation

## Overview

The notification system is built using Firebase Cloud Messaging (FCM) for push notifications and Notifee for local notification display and management. The architecture follows industry best practices with clear separation of concerns.

## Architecture

### Components

1. **NotificationService** (`src/services/notificationService.ts`)
   - Core service handling all Notifee operations
   - Channel management
   - Notification display
   - Badge management
   - Permission handling
   - Action button management

2. **useNotification Hook** (`src/screens/Notification/useNotification.ts`)
   - React hook for FCM integration
   - Manages FCM token lifecycle
   - Handles foreground/background/quit state notifications
   - Bridges FCM messages to NotificationService
   - Manages notification event listeners

3. **FCM Utils** (`src/utils/fcmUtils.ts`)
   - Token storage and retrieval
   - Backend registration
   - Token refresh handling

## Notification Channels

The system uses four distinct channels with different priority levels:

### 1. Alerts Channel (High Priority)
- **ID**: `alerts`
- **Use For**: Rain alerts, critical errors
- **Priority**: HIGH
- **Sound**: ✓
- **Vibration**: ✓ (300ms, 500ms)
- **Badge**: ✓

### 2. Updates Channel (Default Priority)
- **ID**: `updates`
- **Use For**: Humidity updates, cover status changes
- **Priority**: DEFAULT
- **Sound**: ✓
- **Vibration**: ✓ (200ms, 300ms)
- **Badge**: ✓

### 3. Schedules Channel (Default Priority)
- **ID**: `schedules`
- **Use For**: Schedule reminders, task notifications
- **Priority**: DEFAULT
- **Sound**: ✓
- **Vibration**: ✗
- **Badge**: ✓

### 4. System Channel (Low Priority)
- **ID**: `system`
- **Use For**: General system messages
- **Priority**: LOW
- **Sound**: ✓
- **Vibration**: ✗
- **Badge**: ✗

## Notification Types

```typescript
export const NOTIFICATION_TYPES = {
  RAIN: 'rain',        // Rain alerts → Alerts channel
  HUMIDITY: 'humidity', // Humidity updates → Updates channel
  COVER: 'cover',       // Cover status → Updates channel
  ERROR: 'error',       // System errors → Alerts channel
  SCHEDULE: 'schedule', // Scheduled tasks → Schedules channel
  SYSTEM: 'system',     // System messages → System channel
}
```

## Notification States

### Foreground (App Active)
- Notification displayed via Notifee
- Visual banner/heads-up notification
- Sound and vibration
- Added to in-app notification list
- Badge count incremented

### Background (App Minimized)
- System displays notification automatically
- When tapped, app opens and notification is processed
- Badge count decremented on interaction

### Quit (App Closed)
- System displays notification automatically
- When tapped, app launches and notification is processed
- Initial notification checked on app startup

## Features

### 1. Action Buttons
Notifications can include contextual action buttons:

- **Rain/Humidity**: "View Details", "Dismiss"
- **Schedule**: "View Schedule", "Snooze"
- **Error**: "View Error"

### 2. Badge Management
Automatic badge count management:
- Increment when notification received
- Decrement when notification interacted with
- Manual control via NotificationService methods

### 3. Deep Linking
Notifications support deep linking to specific app screens via action buttons and data payload.

### 4. Permission Management
- Cross-platform permission request (Android 13+, iOS)
- Permission status checking
- Direct link to system notification settings

### 5. Channel-based Routing
Automatic routing to appropriate channel based on notification type with correct priority and behavior.

## Usage

### Displaying a Notification

```typescript
import * as NotificationService from '../../services/notificationService';

await NotificationService.displayNotification({
  title: 'Heavy Rain Alert',
  body: 'Rain detected. Cover has been activated.',
  type: 'rain',
  data: {
    deviceId: '12345',
    severity: 'high',
  },
});
```

### Managing Badge Count

```typescript
// Increment
await NotificationService.incrementBadgeCount();

// Decrement
await NotificationService.decrementBadgeCount();

// Set specific count
await NotificationService.setBadgeCount(5);

// Clear
await NotificationService.clearBadgeCount();
```

### Handling Notification Actions

```typescript
const handleNotificationPress = useCallback(async (event: any) => {
  const result = NotificationService.handleNotificationPress(event);

  if (result) {
    const { actionId, data } = result;

    switch (actionId) {
      case 'view_details':
        // Navigate to details screen
        navigation.navigate('Details', { id: data.deviceId });
        break;
      case 'view_schedule':
        // Navigate to schedule screen
        navigation.navigate('Schedule');
        break;
      // ... handle other actions
    }
  }
}, []);
```

### Checking Permissions

```typescript
const hasPermission = await NotificationService.checkNotificationPermission();

if (!hasPermission) {
  const granted = await NotificationService.requestNotificationPermission();

  if (!granted) {
    // Show alert or open settings
    await NotificationService.openNotificationSettings();
  }
}
```

## FCM Payload Format

### Basic Payload

```json
{
  "notification": {
    "title": "Rain Alert",
    "body": "Heavy rain detected in your area"
  },
  "data": {
    "type": "rain",
    "deviceId": "12345",
    "timestamp": "2025-01-15T10:30:00Z"
  }
}
```

### With Priority

```json
{
  "notification": {
    "title": "System Error",
    "body": "Critical system failure detected"
  },
  "data": {
    "type": "error",
    "errorCode": "SYS_001",
    "severity": "critical"
  },
  "android": {
    "priority": "high"
  },
  "apns": {
    "headers": {
      "apns-priority": "10"
    }
  }
}
```

## Android Configuration

### AndroidManifest.xml

Required permissions:
- `android.permission.POST_NOTIFICATIONS` - Android 13+ notification permission
- `android.permission.VIBRATE` - Vibration support
- `android.permission.RECEIVE_BOOT_COMPLETED` - Persist notifications on reboot
- `android.permission.WAKE_LOCK` - Wake device for important notifications

Firebase metadata:
- Default notification icon
- Default notification color
- Default channel ID (alerts)

## Best Practices

### 1. Channel Selection
Always specify the correct notification type to ensure proper channel routing:

```typescript
// Good
displayNotification({ title, body, type: 'rain' });

// Bad - will default to system channel
displayNotification({ title, body });
```

### 2. Badge Management
Keep badge count in sync with actual unread notifications:

```typescript
// When notification is read/dismissed
await NotificationService.decrementBadgeCount();

// When clearing all notifications
await NotificationService.clearBadgeCount();
```

### 3. Error Handling
Always handle notification errors gracefully:

```typescript
try {
  await NotificationService.displayNotification(payload);
} catch (error) {
  console.error('Failed to display notification:', error);
  // Fallback: use in-app alert
  Alert.alert(payload.title, payload.body);
}
```

### 4. Permission Timing
Request permissions at appropriate times:
- ✓ During app initialization (current implementation)
- ✓ After user completes onboarding
- ✓ When user enables a feature requiring notifications
- ✗ Immediately on app launch without context

### 5. Action Button Design
Keep action buttons clear and actionable:
- Maximum 2-3 actions per notification
- Use clear, concise labels
- Provide dismissal option for non-critical notifications

## Testing

### Test Foreground Notifications

1. Ensure app is running and in foreground
2. Send test notification from Firebase Console or backend
3. Verify:
   - Heads-up notification appears
   - Sound plays
   - Vibration occurs
   - Badge increments
   - Notification appears in app notification list

### Test Background Notifications

1. Minimize app (home button)
2. Send test notification
3. Verify:
   - System notification appears
   - Tapping opens app
   - Notification data is processed
   - Badge decrements on interaction

### Test Action Buttons

1. Send notification with actions
2. Long-press notification (or expand)
3. Verify action buttons are visible
4. Tap action button
5. Verify correct action is triggered

## Troubleshooting

### Notifications Not Appearing in Foreground

1. Check if channels are initialized:
   ```typescript
   await NotificationService.initializeNotificationChannels();
   ```

2. Verify permission is granted:
   ```typescript
   const granted = await NotificationService.checkNotificationPermission();
   ```

3. Check console for errors in `displayNotification()`

### Badge Count Not Updating

1. Ensure badge management calls are made:
   - Increment on notification receive
   - Decrement on notification interaction

2. Verify channel has `badge: true` setting

### Action Buttons Not Working

1. Check Notifee event listeners are registered
2. Verify `handleNotificationPress` is implemented
3. Ensure action IDs match in service and handler

## Migration Notes

### From Old Implementation

The new implementation replaces direct Notifee calls with service methods:

**Before:**
```typescript
await notifee.displayNotification({
  title,
  body,
  android: { channelId: 'default', ... }
});
```

**After:**
```typescript
await NotificationService.displayNotification({
  title,
  body,
  type: 'rain',
});
```

Benefits:
- Automatic channel selection
- Consistent configuration
- Built-in error handling
- Centralized management

## Future Enhancements

- [ ] Scheduled notifications
- [ ] Notification grouping
- [ ] Notification priority override
- [ ] Custom notification sounds per type
- [ ] Rich media notifications (images, videos)
- [ ] Progress notifications for long-running tasks
- [ ] Notification history persistence

## References

- [Notifee Documentation](https://notifee.app/)
- [Firebase Cloud Messaging](https://firebase.google.com/docs/cloud-messaging)
- [Android Notification Guidelines](https://developer.android.com/develop/ui/views/notifications)
- [iOS Notification Guidelines](https://developer.apple.com/design/human-interface-guidelines/notifications)
