/**
 * Schedule Screen
 *
 * Main screen for managing dryline schedules
 * Refactored with service layer and reusable components
 */

import React, { useState, useEffect, useCallback } from 'react';
import { View, StyleSheet, Text, Alert, ScrollView, Switch } from 'react-native';
import { Button } from 'react-native-paper';
import * as ScheduleService from '../../services/scheduleService';
import {
  ScheduleProgress,
  ScheduleForm,
  ScheduleList,
  ScheduleDetailModal,
} from '../../components/schedule';

const ScheduleScreen = () => {
  // State
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [deviceStatus, setDeviceStatus] = useState<ScheduleService.DeviceStatus | null>(null);
  const [activeSchedule, setActiveSchedule] = useState<ScheduleService.Schedule | null>(null);
  const [recentSchedules, setRecentSchedules] = useState<ScheduleService.Schedule[]>([]);

  const [loadingStatus, setLoadingStatus] = useState(true);
  const [loadingSchedules, setLoadingSchedules] = useState(false);
  const [deletingScheduleId, setDeletingScheduleId] = useState<string | null>(null);

  const [modalVisible, setModalVisible] = useState(false);
  const [modalSchedule, setModalSchedule] = useState<ScheduleService.Schedule | null>(null);
  const [modalLoading, setModalLoading] = useState(false);

  const [rainNotificationsEnabled, setRainNotificationsEnabled] = useState(true);

  // Initialize device ID
  useEffect(() => {
    const initializeDevice = async () => {
      try {
        const id = await ScheduleService.getOrCreateDeviceId();
        setDeviceId(id);
        console.log('[ScheduleScreen] Device ID initialized:', id);
      } catch (error) {
        console.error('[ScheduleScreen] Error initializing device ID:', error);
        Alert.alert('Error', 'Failed to initialize device. Please restart the app.');
      }
    };

    initializeDevice();
  }, []);

  // Check device status and active schedule
  const checkDeviceStatus = useCallback(async () => {
    if (!deviceId) {
      setActiveSchedule(null);
      setDeviceStatus(null);
      setLoadingStatus(false);
      return;
    }

    setLoadingStatus(true);
    try {
      const status = await ScheduleService.getDeviceStatus(deviceId);
      setDeviceStatus(status);

      const active = ScheduleService.findActiveSchedule(status);
      setActiveSchedule(active);
    } catch (error) {
      console.error('[ScheduleScreen] Error checking device status:', error);
      setActiveSchedule(null);
      setDeviceStatus(null);
    } finally {
      setLoadingStatus(false);
    }
  }, [deviceId]);

  // Fetch recent schedules
  const fetchRecentSchedules = useCallback(async () => {
    if (!deviceId) {
      setRecentSchedules([]);
      return;
    }

    setLoadingSchedules(true);
    try {
      const schedules = await ScheduleService.getDeviceSchedules(deviceId);
      setRecentSchedules(schedules);
    } catch (error) {
      console.error('[ScheduleScreen] Error fetching schedules:', error);
      setRecentSchedules([]);
    } finally {
      setLoadingSchedules(false);
    }
  }, [deviceId]);

  // Initial load
  useEffect(() => {
    if (deviceId) {
      checkDeviceStatus();
      fetchRecentSchedules();
    }
  }, [deviceId, checkDeviceStatus, fetchRecentSchedules]);

  // Auto-refresh active session
  useEffect(() => {
    if (!deviceId) return;

    const interval = setInterval(() => {
      if (!loadingStatus) {
        checkDeviceStatus();
      }
    }, ScheduleService.SESSION_CHECK_INTERVAL);

    return () => clearInterval(interval);
  }, [deviceId, loadingStatus, checkDeviceStatus]);

  // Handle schedule created
  const handleScheduleCreated = () => {
    checkDeviceStatus();
    fetchRecentSchedules();
  };

  // Handle schedule press (show details)
  const handleSchedulePress = async (schedule: ScheduleService.Schedule) => {
    setModalSchedule(null);
    setModalLoading(true);
    setModalVisible(true);

    try {
      const fullSchedule = await ScheduleService.getSchedule(schedule.id);
      setModalSchedule(fullSchedule);
    } catch (error) {
      console.error('[ScheduleScreen] Error loading schedule:', error);
      setModalVisible(false);
      Alert.alert('Error', 'Failed to load schedule details');
    } finally {
      setModalLoading(false);
    }
  };

  // Handle schedule delete
  const handleScheduleDelete = async (scheduleId: string) => {
    Alert.alert(
      'Delete Schedule',
      'Are you sure you want to delete this schedule?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeletingScheduleId(scheduleId);
            try {
              await ScheduleService.cancelSchedule(scheduleId);
              Alert.alert('Success', 'Schedule deleted successfully');
              await fetchRecentSchedules();
              await checkDeviceStatus();
            } catch (error: any) {
              console.error('[ScheduleScreen] Error deleting schedule:', error);
              const errorMessage = error?.response?.data?.message ||
                                  error?.message ||
                                  'Failed to delete schedule';
              Alert.alert('Error', errorMessage);
            } finally {
              setDeletingScheduleId(null);
            }
          },
        },
      ]
    );
  };

  // Handle modal cancel
  const handleModalCancel = async (scheduleId: string) => {
    try {
      await ScheduleService.cancelSchedule(scheduleId);
      Alert.alert('Success', 'Schedule cancelled successfully');
      setModalVisible(false);
      await fetchRecentSchedules();
      await checkDeviceStatus();
    } catch (error: any) {
      console.error('[ScheduleScreen] Error cancelling schedule:', error);
      const errorMessage = error?.response?.data?.message ||
                          error?.message ||
                          'Failed to cancel schedule';
      Alert.alert('Error', errorMessage);
    }
  };

  // Handle notification toggle in modal
  const handleNotificationToggle = () => {
    // Refresh schedules to reflect change
    fetchRecentSchedules();
  };

  // Handle emergency stop
  const handleEmergencyStop = () => {
    const currentScheduleId = deviceStatus?.currentSchedule?.id || activeSchedule?.id;

    if (!currentScheduleId) {
      Alert.alert('Error', 'No active schedule found to cancel');
      return;
    }

    Alert.alert(
      'Emergency Stop',
      'This will cancel the current active schedule. Are you sure?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Stop',
          style: 'destructive',
          onPress: async () => {
            try {
              await ScheduleService.cancelSchedule(currentScheduleId);
              Alert.alert('Success', 'Schedule stopped successfully');
              setTimeout(() => {
                checkDeviceStatus();
                fetchRecentSchedules();
              }, 2000);
            } catch (error: any) {
              console.error('[ScheduleScreen] Error stopping schedule:', error);

              let alertTitle = 'Error';
              let alertMessage = 'Failed to stop schedule';

              if (error?.response?.status === 400) {
                alertTitle = 'Cannot Cancel Active Schedule';
                alertMessage = 'This schedule is currently active. Try using the cover controls in the Home screen.';
              } else if (error?.response?.status === 404) {
                alertTitle = 'Schedule Not Found';
                alertMessage = 'The schedule was not found. It may have already completed.';
              } else {
                alertMessage = error?.response?.data?.message ||
                              error?.message ||
                              'Failed to stop schedule';
              }

              Alert.alert(alertTitle, alertMessage);
            }
          },
        },
      ]
    );
  };

  // UI state
  const isSessionActive = !!activeSchedule;
  const hasActiveSchedule = !!deviceStatus?.currentSchedule || !!activeSchedule;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Progress Section */}
        <ScheduleProgress
          schedule={activeSchedule}
          onPress={() => {
            if (activeSchedule) {
              handleSchedulePress(activeSchedule);
            }
          }}
        />

        {/* Rain Notification Toggle */}
        <View style={styles.settingRow}>
          <Text style={[styles.settingLabel, isSessionActive && styles.disabledText]}>
            Notify if rain detected
          </Text>
          <Switch
            value={rainNotificationsEnabled}
            onValueChange={setRainNotificationsEnabled}
            thumbColor={rainNotificationsEnabled ? '#2196F3' : '#f4f3f4'}
            trackColor={{ false: '#ccc', true: '#BBDEFB' }}
            disabled={isSessionActive}
          />
        </View>

        {/* Schedule Form */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Create Schedule</Text>
          {deviceId ? (
            <ScheduleForm
              deviceId={deviceId}
              isDisabled={isSessionActive}
              onScheduleCreated={handleScheduleCreated}
            />
          ) : (
            <Text style={styles.loadingText}>Initializing device...</Text>
          )}
        </View>

        {/* Emergency Stop Button */}
        <Button
          mode="contained"
          style={[
            styles.emergencyButton,
            !hasActiveSchedule && styles.disabledButton,
          ]}
          labelStyle={[
            styles.emergencyButtonLabel,
            !hasActiveSchedule && styles.disabledButtonLabel,
          ]}
          onPress={handleEmergencyStop}
          disabled={!hasActiveSchedule}
          icon="alert-circle"
        >
          Cancel Active Schedule
        </Button>

        {/* Recent Schedules List */}
        <View style={styles.listSection}>
          <ScheduleList
            schedules={recentSchedules}
            loading={loadingSchedules}
            onRefresh={fetchRecentSchedules}
            onSchedulePress={handleSchedulePress}
            onScheduleDelete={handleScheduleDelete}
            deletingScheduleId={deletingScheduleId}
          />
        </View>
      </ScrollView>

      {/* Schedule Detail Modal */}
      <ScheduleDetailModal
        visible={modalVisible}
        schedule={modalSchedule}
        loading={modalLoading}
        onClose={() => setModalVisible(false)}
        onCancel={handleModalCancel}
        onNotificationToggle={handleNotificationToggle}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#222',
    marginBottom: 12,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '500',
    color: '#222',
  },
  disabledText: {
    color: '#999',
  },
  emergencyButton: {
    borderRadius: 8,
    paddingVertical: 4,
    marginBottom: 24,
    backgroundColor: '#D32F2F',
  },
  disabledButton: {
    backgroundColor: '#E0E0E0',
  },
  emergencyButtonLabel: {
    fontWeight: '700',
    fontSize: 15,
  },
  disabledButtonLabel: {
    color: '#999',
  },
  listSection: {
    flex: 1,
    minHeight: 200,
  },
  loadingText: {
    textAlign: 'center',
    color: '#666',
    fontSize: 14,
    paddingVertical: 20,
  },
});

export default ScheduleScreen;
