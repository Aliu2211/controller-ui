/**
 * Sample React Native App
 * https://github.com/facebook/react-native
 *
 * @format
 */

import React from 'react';
import {NavigationContainer} from '@react-navigation/native';
import {StatusBar, useColorScheme} from 'react-native';
import {Colors} from 'react-native/Libraries/NewAppScreen';
import {useNotification} from './src/screens/Notification/useNotification'; // Import the custom hook
import { NotificationsProvider } from './src/hooks/useNotifications';
import BootSplash from 'react-native-bootsplash';
import BottomTabNavigator from './src/navigation/BottomTabNavigator';
import ErrorBoundary from './src/components/ErrorBoundary';

function App(): React.JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';
  // Initialize notifications inside the provider so notification listeners
  // can update the shared notifications context.
  const NotificationInitializer = () => {
    useNotification();
    return null;
  };
  // Import and use the custom hook for notifications

  return (
    <NotificationsProvider>
      <ErrorBoundary>
        <NavigationContainer onReady={() => {
          try { BootSplash.hide({ fade: true }); } catch (e) { console.warn('BootSplash.hide failed', e); }
        }}>
          <StatusBar
            barStyle={isDarkMode ? 'light-content' : 'dark-content'}
            backgroundColor={isDarkMode ? Colors.darker : Colors.lighter}
          />
          <NotificationInitializer />
          <BottomTabNavigator />
        </NavigationContainer>
      </ErrorBoundary>
    </NotificationsProvider>
  );
}

export default App;
