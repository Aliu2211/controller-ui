import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useColorScheme } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

import HomeScreen from '../screens/HomeScreen/HomeScreen';
import ScheduleScreen from '../screens/ScheduleScreen/ScheduleScreen';
import NotificationsScreen from '../screens/Notification/NotificationsScreen';

export type RootTabParamList = {
  Home: undefined;
  Schedule: undefined;
  Notifications: undefined;
};

const Tab = createBottomTabNavigator<RootTabParamList>();

const getTabBarIcon = (route: any) => ({ focused, color, size }: { focused: boolean; color: string; size: number }) => {
  let iconName: string;

  switch (route.name) {
    case 'Home':
      iconName = focused ? 'home' : 'home-outline';
      break;
    case 'Schedule':
      iconName = focused ? 'calendar' : 'calendar-outline';
      break;
    case 'Notifications':
      iconName = focused ? 'notifications' : 'notifications-outline';
      break;
    default:
      iconName = 'help-outline';
  }

  return <Icon name={iconName} size={size} color={color} />;
};

const BottomTabNavigator: React.FC = () => {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: getTabBarIcon(route),
        tabBarActiveTintColor: '#007AFF',
        tabBarInactiveTintColor: isDarkMode ? '#8E8E93' : '#8E8E93',
        tabBarStyle: {
          backgroundColor: isDarkMode ? '#1C1C1E' : '#F2F2F7',
          borderTopColor: isDarkMode ? '#38383A' : '#C6C6C8',
          borderTopWidth: 1,
          paddingBottom: 5,
          paddingTop: 5,
          height: 100,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: '500',
        },
        // headerShown: false,
        headerStyle: {
          backgroundColor: isDarkMode ? '#1C1C1E' : '#F2F2F7',
          borderBottomColor: isDarkMode ? '#38383A' : '#C6C6C8',
          borderBottomWidth: 1,

        },
        headerTintColor: isDarkMode ? '#FFFFFF' : '#000000',
        headerTitleStyle: {
          fontWeight: '600',
          fontSize: 17,
         // color: 'red',
         // textAlign: 'center',
          left: 150,
          //  justifyContent: 'center',
          //  alignItems: 'center',

        },
      })}>
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: 'Home',
          tabBarLabel: 'Home',
        }}
      />
      <Tab.Screen
        name="Schedule"
        component={ScheduleScreen}
        options={{
          title: 'Schedule',
          tabBarLabel: 'Schedule',
        }}
      />
      <Tab.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{
          title: 'Notifications',
          tabBarLabel: 'Notifications',
        }}
      />
    </Tab.Navigator>
  );
};

export default BottomTabNavigator;
