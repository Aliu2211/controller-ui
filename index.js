/**
 * @format
 */

import {AppRegistry} from 'react-native';
let messaging;
try {
  // Importing the messaging module may succeed even if native setup is incomplete,
  // but calling messaging() can throw. We'll attempt to require it and guard calls.
  // Using require here allows the app to start even if the native module is missing.
  messaging = require('@react-native-firebase/messaging').default;
} catch (e) {
  // If the native module isn't available or fails to initialize, log and continue.
  // This prevents the app from crashing on startup (which would leave the splash visible).
  // Native issues should be diagnosed separately (Gradle/cmake errors etc.).
  console.warn('Firebase messaging native module not available:', e);
}
import App from './App';
import {name as appName} from './app.json';


// Register background handler if messaging is available and callable.
try {
  if (messaging && typeof messaging === 'function') {
    messaging().setBackgroundMessageHandler(async remoteMessage => {
    // Keep this log lightweight — if messaging native module is broken this will be skipped.
    console.log('Message handled in the background!', remoteMessage);
    });
  }
} catch (e) {
  // Don't allow background handler registration failures to block app startup.
  console.warn('Failed to register background message handler:', e);
}

AppRegistry.registerComponent(appName, () => App);
