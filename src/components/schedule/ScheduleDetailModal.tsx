/**
 * Schedule Detail Modal Component
 * Shows detailed information about a schedule
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
  Switch,
  Alert,
  ScrollView,
} from 'react-native';
import { Button } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import * as ScheduleService from '../../services/scheduleService';

interface ScheduleDetailModalProps {
  visible: boolean;
  schedule: ScheduleService.Schedule | null;
  loading?: boolean;
  onClose: () => void;
  onCancel?: (scheduleId: string) => void;
  onNotificationToggle?: (scheduleId: string, enabled: boolean) => void;
}

export const ScheduleDetailModal: React.FC<ScheduleDetailModalProps> = ({
  visible,
  schedule,
  loading = false,
  onClose,
  onCancel,
  onNotificationToggle,
}) => {
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    schedule?.enableNotifications ?? true
  );
  const [isUpdating, setIsUpdating] = useState(false);

  React.useEffect(() => {
    if (schedule) {
      setNotificationsEnabled(schedule.enableNotifications ?? true);
    }
  }, [schedule]);

  const progress = schedule ? ScheduleService.getScheduleProgress(schedule) : null;

  const handleNotificationToggle = async (value: boolean) => {
    if (!schedule) return;

    const previousValue = notificationsEnabled;
    setNotificationsEnabled(value);
    setIsUpdating(true);

    try {
      await ScheduleService.updateSchedule(schedule.id, {
        enableNotifications: value,
      });
      onNotificationToggle?.(schedule.id, value);
    } catch (error) {
      console.error('[ScheduleDetailModal] Error updating notifications:', error);
      // Revert on error
      setNotificationsEnabled(previousValue);
      Alert.alert('Error', 'Failed to update notification setting');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCancel = () => {
    if (!schedule) return;

    Alert.alert(
      'Cancel Schedule',
      'Are you sure you want to cancel this schedule?',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes, Cancel',
          style: 'destructive',
          onPress: () => {
            onCancel?.(schedule.id);
            onClose();
          },
        },
      ]
    );
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          <View style={styles.header}>
            <Text style={styles.title}>Schedule Details</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Icon name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#2196F3" />
              <Text style={styles.loadingText}>Loading schedule...</Text>
            </View>
          ) : schedule && progress ? (
            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
              {/* Status Badge */}
              <View
                style={[
                  styles.statusCard,
                  {
                    backgroundColor: progress.isActive
                      ? '#E8F5E9'
                      : progress.isPending
                      ? '#FFF3E0'
                      : '#F5F5F5',
                  },
                ]}
              >
                <Icon
                  name={
                    progress.isActive
                      ? 'play-circle-filled'
                      : progress.isPending
                      ? 'schedule'
                      : 'check-circle'
                  }
                  size={32}
                  color={
                    progress.isActive
                      ? '#4CAF50'
                      : progress.isPending
                      ? '#FF9800'
                      : '#666'
                  }
                />
                <Text style={styles.statusTitle}>
                  {progress.isActive
                    ? 'Active Session'
                    : progress.isPending
                    ? 'Scheduled'
                    : 'Completed'}
                </Text>
                <Text style={styles.statusDescription}>{progress.progressIndicator}</Text>
              </View>

              {/* Progress Bar (for active sessions) */}
              {progress.isActive && (
                <View style={styles.progressSection}>
                  <View style={styles.progressBar}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${progress.progress}%` },
                      ]}
                    />
                  </View>
                  <Text style={styles.progressLabel}>
                    {Math.round(progress.progress)}% Complete
                  </Text>
                </View>
              )}

              {/* Schedule Information */}
              <View style={styles.infoSection}>
                <View style={styles.infoRow}>
                  <Icon name="event" size={20} color="#666" />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Schedule ID</Text>
                    <Text style={styles.infoValue}>{schedule.id}</Text>
                  </View>
                </View>

                <View style={styles.infoRow}>
                  <Icon name="devices" size={20} color="#666" />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Device ID</Text>
                    <Text style={styles.infoValue} numberOfLines={1}>
                      {schedule.deviceId || 'N/A'}
                    </Text>
                  </View>
                </View>

                <View style={styles.infoRow}>
                  <Icon name="schedule" size={20} color="#666" />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>Start Time</Text>
                    <Text style={styles.infoValue}>
                      {ScheduleService.formatDateTime12Hour(new Date(schedule.startTime))}
                    </Text>
                  </View>
                </View>

                <View style={styles.infoRow}>
                  <Icon name="event-available" size={20} color="#666" />
                  <View style={styles.infoContent}>
                    <Text style={styles.infoLabel}>End Time</Text>
                    <Text style={styles.infoValue}>
                      {ScheduleService.formatDateTime12Hour(new Date(schedule.endTime))}
                    </Text>
                  </View>
                </View>

                {progress.isActive && (
                  <>
                    <View style={styles.infoRow}>
                      <Icon name="timer" size={20} color="#4CAF50" />
                      <View style={styles.infoContent}>
                        <Text style={styles.infoLabel}>Elapsed Time</Text>
                        <Text style={[styles.infoValue, styles.activeValue]}>
                          {progress.elapsedTime}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.infoRow}>
                      <Icon name="timelapse" size={20} color="#FF9800" />
                      <View style={styles.infoContent}>
                        <Text style={styles.infoLabel}>Remaining Time</Text>
                        <Text style={[styles.infoValue, styles.warningValue]}>
                          {progress.remainingTime}
                        </Text>
                      </View>
                    </View>
                  </>
                )}
              </View>

              {/* Notification Toggle */}
              <View style={styles.settingsSection}>
                <View style={styles.settingRow}>
                  <View style={styles.settingInfo}>
                    <Icon name="notifications-active" size={20} color="#2196F3" />
                    <Text style={styles.settingLabel}>Push Notifications</Text>
                  </View>
                  <Switch
                    value={notificationsEnabled}
                    onValueChange={handleNotificationToggle}
                    disabled={isUpdating || progress.isCompleted}
                    thumbColor={notificationsEnabled ? '#2196F3' : '#f4f3f4'}
                    trackColor={{ false: '#ccc', true: '#BBDEFB' }}
                  />
                </View>
                <Text style={styles.settingDescription}>
                  Receive notifications about this schedule
                </Text>
              </View>

              {/* Actions */}
              {(progress.isPending || progress.isActive) && onCancel && (
                <View style={styles.actions}>
                  <Button
                    mode="contained"
                    onPress={handleCancel}
                    style={styles.cancelButton}
                    labelStyle={styles.cancelButtonLabel}
                    icon="close-circle"
                  >
                    Cancel Schedule
                  </Button>
                </View>
              )}
            </ScrollView>
          ) : (
            <View style={styles.emptyContainer}>
              <Icon name="event-busy" size={48} color="#BDBDBD" />
              <Text style={styles.emptyText}>No schedule data available</Text>
            </View>
          )}

          <View style={styles.footer}>
            <Button mode="outlined" onPress={onClose} style={styles.closeButtonBottom}>
              Close
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modal: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#222',
  },
  closeButton: {
    padding: 4,
  },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  statusCard: {
    alignItems: 'center',
    padding: 20,
    borderRadius: 12,
    marginBottom: 20,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#222',
    marginTop: 8,
  },
  statusDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
    textAlign: 'center',
  },
  progressSection: {
    marginBottom: 20,
  },
  progressBar: {
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: 8,
    backgroundColor: '#4CAF50',
    borderRadius: 4,
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4CAF50',
    textAlign: 'center',
  },
  infoSection: {
    marginBottom: 20,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  infoContent: {
    flex: 1,
    marginLeft: 12,
  },
  infoLabel: {
    fontSize: 12,
    color: '#999',
    marginBottom: 2,
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 15,
    color: '#222',
    fontWeight: '500',
  },
  activeValue: {
    color: '#4CAF50',
  },
  warningValue: {
    color: '#FF9800',
  },
  settingsSection: {
    backgroundColor: '#F8F9FA',
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222',
  },
  settingDescription: {
    fontSize: 12,
    color: '#666',
    marginLeft: 32,
  },
  actions: {
    marginBottom: 20,
  },
  cancelButton: {
    backgroundColor: '#D32F2F',
    borderRadius: 8,
    paddingVertical: 4,
  },
  cancelButtonLabel: {
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
  },
  closeButtonBottom: {
    borderRadius: 8,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    fontSize: 14,
    color: '#666',
    marginTop: 16,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginTop: 16,
  },
});
