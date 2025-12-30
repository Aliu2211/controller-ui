/* eslint-disable @typescript-eslint/no-unused-vars */
import React, { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, StyleSheet, Image, Alert, TouchableOpacity } from 'react-native';
import { Text, Card, Button, Switch } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { sendSMS } from '../../api/sms';
import { getDrylineDeviceStatus } from '../../api/dryline';
import { getSystemStatusSummary, getDeviceSystemStatus } from '../../api/system';
import { sendNotification } from '../../api/notifications';
import { getFcmToken } from '../../utils/fcmUtils';

const DEVICE_ID_KEY = 'dryline_device_id';
const getOrCreateDeviceId = async () => {
  let deviceId = await AsyncStorage.getItem(DEVICE_ID_KEY);
  if (!deviceId) {
    deviceId = 'dryline-' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
    await AsyncStorage.setItem(DEVICE_ID_KEY, deviceId);
  }
  return deviceId;
};

const HomeScreen = () => {
  const [isCoverOpen, setIsCoverOpen] = useState(false);
  const [humidity, setHumidity] = useState<number | null>(null);
  const [weather, setWeather] = useState<string>('0');
  const [gsmSignalStrength, setGsmSignalStrength] = useState<number | null>(null);
  const [isAutoMode, setIsAutoMode] = useState(false);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [fcmToken, setFcmToken] = useState<string | null>(null);

  // Load FCM token from storage
  useEffect(() => {
    const loadFcmToken = async () => {
      try {
        const token = await getFcmToken();
        setFcmToken(token);
      } catch (error) {
        console.log('Error loading FCM token:', error);
      }
    };
    loadFcmToken();
  }, []);

  // Helper function to send notifications
  const sendCoverNotification = async (title: string, body: string) => {
    if (!fcmToken) {
      console.log('No FCM token available for notifications');
      return;
    }

    try {
      await sendNotification({
        token: fcmToken,
        title,
        body,
      });
      console.log('Cover notification sent successfully');
    } catch (error) {
      console.error('Failed to send cover notification:', error);
      // Don't show error to user as notifications are not critical
    }
  };

  // Fetch system and device status
  const fetchDeviceStatus = useCallback(async () => {
    try {
      const id = await getOrCreateDeviceId();
      setDeviceId(id);

      // Get overall system status
      const systemStatus = await getSystemStatusSummary();
      // Example: systemStatus = { status: 'ok', uptime: 12345.67, timestamp: '...' }
      // You can display systemStatus.status, systemStatus.uptime, etc.

      // Get latest status for this device
      const deviceStatus = await getDeviceSystemStatus(id);
      // Example: deviceStatus = { success: true, data: { ... }, ... }
      const payload = deviceStatus?.data?.payload;

      setHumidity(payload?.humidity ?? null);
      setWeather(payload?.weatherCondition ?? 'N/A');
      setGsmSignalStrength(payload?.gsmSignalStrength ?? null);

      // You can also display deviceStatus.data.timestamp, etc.
      // Don't override local state from SMS commands with backend data during regular fetches
      if (deviceId === null) { // Only on initial load when deviceId is not set yet
        try {
          const drylineStatus = await getDrylineDeviceStatus(id);
          if (drylineStatus?.isOpen !== undefined) {
            setIsCoverOpen(drylineStatus.isOpen);
          }
        } catch (drylineError) {
          console.log('Could not fetch dryline status:', drylineError);
          // Don't show error for dryline status, just log it
        }
      }

    } catch (error: any) {
      console.error('Failed to load system status:', error);
      setHumidity(null);
      setWeather('N/A');
      setGsmSignalStrength(null);
      Alert.alert('Error', 'Could not load system status');
    }
  }, [deviceId]);

  // Load deviceId and device status on mount
  useEffect(() => {
    fetchDeviceStatus();
  }, [fetchDeviceStatus]);

  // Refetch device status every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      fetchDeviceStatus();
    }, 30000); // 30 seconds
    return () => clearInterval(interval);
  }, [fetchDeviceStatus]);



  const handleOpenCover = async () => {
    try {
      const res = await sendSMS({
        to: '+233575060117',
        message: 'open',
        accountIndex: 0,
      });

      // Only update state if the command was successful
      if (res && res.success) {
        // log provider message id if available
        if (res.data?.messageId) {
          console.log('SMS sent, provider messageId:', res.data.messageId);
        }
        setIsCoverOpen(true);
        Alert.alert('Success', 'Cover opened successfully!');

        // Send notification about cover opening
        await sendCoverNotification(
          'Cover Opened',
          'The drying line cover has been opened successfully'
        );

        // Refresh device status to sync with backend
        setTimeout(() => fetchDeviceStatus(), 2000); // Wait 2 seconds for device to respond
      } else {
        Alert.alert('Warning', `Open command sent but status unclear: ${JSON.stringify(res)}`);
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to send open command');
    }
  };

  const handleCloseCover = async () => {
    try {
      const res = await sendSMS({
        to: '+233575060117',
        message: 'close',
        accountIndex: 0,
      });

      // Only update state if the command was successful
      if (res && res.success) {
        if (res.data?.messageId) {
          console.log('SMS sent, provider messageId:', res.data.messageId);
        }
        setIsCoverOpen(false);
        Alert.alert('Success', 'Cover closed successfully!');

        // Send notification about cover closing
        await sendCoverNotification(
          'Cover Closed',
          'The drying line cover has been closed successfully'
        );

        // Refresh device status to sync with backend
        setTimeout(() => fetchDeviceStatus(), 2000); // Wait 2 seconds for device to respond
      } else {
        Alert.alert('Warning', `Close command sent but status unclear: ${JSON.stringify(res)}`);
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to send close command');
    }
  };

  const handleToggleAutoMode = async (value: boolean) => {
    setIsAutoMode(value);

    // Send notification about auto mode toggle
    const status = value ? 'enabled' : 'disabled';
    await sendCoverNotification(
      'Auto Mode Updated',
      `Auto mode has been ${status} for your drying line`
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* <View style={styles.header}>
        <Icon name="menu" size={24} color="#000" />
        <Text style={styles.title}>Smart Drying Line</Text>
        <View style={styles.placeholder} />
      </View> */}

      <View style={styles.statusSection}>
        <Text style={styles.sectionTitle}>Cover Status</Text>
        <View style={styles.statusRow}>
          <Text style={styles.statusText}>{isCoverOpen ? 'Open' : 'Closed'}</Text>
        </View>
      </View>

      <View style={styles.metricsContainer}>
        <Card style={[styles.metricCard, styles.halfWidth]}>
          <Card.Content>
            <Text style={styles.metricLabel}>Humidity</Text>
            <Text style={styles.metricValue}>
              {humidity !== null ? `${humidity}%` : '0%'}
            </Text>
          </Card.Content>
        </Card>
        <Card style={[styles.metricCard, styles.halfWidth]}>
          <Card.Content>
            <Text style={styles.metricLabel}>Weather</Text>
            <Text style={styles.metricValue}>{weather}</Text>
          </Card.Content>
        </Card>
      </View>

      <Card style={styles.metricCard}>
        <Card.Content>
          <Text style={styles.metricLabel}>GSM Signal</Text>
          <Text style={styles.metricValue}>
            {gsmSignalStrength !== null ? `${gsmSignalStrength}%` : '0%'}
          </Text>
        </Card.Content>
      </Card>

      <View style={styles.controls}>
        <TouchableOpacity
          style={[
            styles.controlButton,
            styles.openButton,
            isCoverOpen && styles.disabledButton,
          ]}
          onPress={handleOpenCover}
          disabled={isCoverOpen}
        >
          <Text style={[
            styles.buttonText,
            isCoverOpen && styles.disabledButtonText,
          ]}>
            Open Cover
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.controlButton,
            styles.closeButton,
            !isCoverOpen && styles.disabledButton,
          ]}
          onPress={handleCloseCover}
          disabled={!isCoverOpen}
        >
          <Text style={[
            styles.buttonText,
            !isCoverOpen && styles.disabledButtonText,
          ]}>
            Close Cover
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.autoModeContainer}>
        <Text style={styles.autoModeText}>Auto Mode</Text>
        <Switch
          value={isAutoMode}
          onValueChange={handleToggleAutoMode}
          color="#10b981"
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  placeholder: {
    width: 24,
  },
  imageCard: {
    marginBottom: 20,
    borderRadius: 12,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: 200,
    borderRadius: 8,
  },
  statusSection: {
    margin: 20,
    marginBottom: 16,
    borderRadius: 15,
    alignSelf: 'center',
    backgroundColor: '#ffff',
    alignItems: 'center',
    elevation: 3,
    width: '100%',
    // height
    // padding: 10,
  },
  sectionTitle: {
    marginTop: 20,
    bottom: 5,
    fontSize: 16,
    color: '#666',
    marginBottom: 8,

    //marginTop: 10,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  statusText: {
    fontSize: 18,
  },
  metricsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
    marginTop: 30,
  },
  metricCard: {
    marginBottom: 16,
    borderRadius: 12,
  },
  halfWidth: {
    width: '48%',
  },
  metricLabel: {
    fontSize: 16,
    color: '#666',
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  controls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  controlButton: {
    flex: 1,
    marginHorizontal: 8,
    marginTop: 30,
  },
  buttonText: {
    color: '#fff',

  },
  openButton: {
    backgroundColor: '#4571e0ff',
    justifyContent: 'center',
    alignItems: 'center',
    color: '#fff',
    borderRadius: 15,
    height: 50,
  },
  closeButton: {
    borderColor: '#4571e0ff',
    backgroundColor: '#4571e0ff',
    justifyContent: 'center',
    alignItems: 'center',
    color: '#fff',
    borderRadius: 15,
    height: 50,
  },
  disabledButton: {
    backgroundColor: '#cccccc',
    borderColor: '#cccccc',
  },
  disabledButtonText: {
    color: '#888888',
  },
  autoModeContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignContent: 'center',
    alignItems: 'center',
    width: '100%',
    left: 10,
    gap: 222,
    marginTop: 20,
  },
  autoModeText: {
    fontSize: 16,
  },
});

export default HomeScreen;
