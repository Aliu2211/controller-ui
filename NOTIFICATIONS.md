# Notifications (FCM) — quick guide

This project uses Firebase Cloud Messaging (native SDKs) to receive push notifications. The app obtains a device FCM token, stores it locally, and registers it with the backend endpoint POST /register-device. The backend is responsible for sending notifications to devices (for scheduled events such as Dryline session start/end).

Files to look at:
- `src/utils/fcmUtils.ts` — helpers to obtain, save and register the FCM token (includes retry/backoff).
- `src/screens/Notification/useNotification.ts` — hook that requests permission, registers token on startup, listens for `onMessage`, `onTokenRefresh` and handles background/foreground notification flows.

Backend endpoints
- POST /register-device
  - Body: { "token": "<FCM_TOKEN>" }
  - Response: 200 on success
- POST /send-notification
  - Body: { "token": "<FCM_TOKEN>", "title": "...", "body": "...", "data": { ... } }
  - Response: 200 on success

Curl examples

Register a token (replace URL & token):

```sh
curl -X POST https://controller-be.onrender.com/register-device \
  -H "Content-Type: application/json" \
  -d '{"token":"YOUR_FCM_TOKEN"}'
```

Send a test notification:

```sh
curl -X POST https://controller-be.onrender.com/send-notification \
  -H "Content-Type: application/json" \
  -d '{"token":"YOUR_FCM_TOKEN","title":"Test","body":"Hello from curl"}'
```

Platform snippets

Web (Firebase v9 modular — minimal example to get token in a browser):

```js
// firebase-web-snippet.js
import { initializeApp } from 'firebase/app';
import { getMessaging, getToken, onMessage } from 'firebase/messaging';

const firebaseConfig = { /* your web config */ };
const app = initializeApp(firebaseConfig);
const messaging = getMessaging(app);

// Request permission and get token
async function initMessaging() {
  try {
    const token = await getToken(messaging, { vapidKey: 'YOUR_PUBLIC_VAPID_KEY' });
    console.log('web fcm token', token);
    // POST token to your backend /register-device
  } catch (err) {
    console.error('Error getting web token', err);
  }
}

onMessage(messaging, (payload) => {
  console.log('Message received in foreground:', payload);
});
```

Android (Kotlin) — receiving token and handling refresh (native):

```kotlin
class MyFirebaseMessagingService : FirebaseMessagingService() {
  override fun onNewToken(token: String) {
    super.onNewToken(token)
    // POST token to your backend (/register-device)
  }

  override fun onMessageReceived(remoteMessage: RemoteMessage) {
    // Build and show a notification using NotificationCompat
  }
}
```

iOS (Swift) — APNs + Firebase bridging (simplified):

```swift
import UIKit
import Firebase

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate, UNUserNotificationCenterDelegate, MessagingDelegate {
  func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    FirebaseApp.configure()
    UNUserNotificationCenter.current().delegate = self
    Messaging.messaging().delegate = self
    UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
      DispatchQueue.main.async {
        UIApplication.shared.registerForRemoteNotifications()
      }
    }
    return true
  }

  func messaging(_ messaging: Messaging, didReceiveRegistrationToken fcmToken: String?) {
    if let token = fcmToken {
      // POST token to your backend (/register-device)
    }
  }
}
```

Notes
- The app currently logs the FCM token to the debug console for testing. Remove or guard this in production.
- If you see native build errors on Windows when compiling C++ (CMake / ninja CreateProcess Access is denied), try:
  - Running the terminal as Administrator
  - Temporarily disabling antivirus or adding exceptions for clang++.exe and ninja.exe
  - Limiting ABIs via `ndk.abiFilters` to avoid building the i686/x86 32-bit target when not required

Next steps
- Revert temporary unconditional FCM token logs before releasing to production.
- Optionally add a "Re-register device" button in-app wired to `obtainAndRegisterFcmToken()` (see `src/utils/fcmUtils.ts`).
