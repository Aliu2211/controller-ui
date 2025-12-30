/**
 * Schedule List Component
 * Displays list of recent/upcoming schedules
 */

import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import * as ScheduleService from '../../services/scheduleService';

interface ScheduleListProps {
  schedules: ScheduleService.Schedule[];
  loading?: boolean;
  onRefresh?: () => void;
  onSchedulePress?: (schedule: ScheduleService.Schedule) => void;
  onScheduleDelete?: (scheduleId: string) => void;
  deletingScheduleId?: string | null;
}

export const ScheduleList: React.FC<ScheduleListProps> = ({
  schedules,
  loading = false,
  onRefresh,
  onSchedulePress,
  onScheduleDelete,
  deletingScheduleId,
}) => {
  const renderScheduleItem = ({ item }: { item: ScheduleService.Schedule }) => {
    const progress = ScheduleService.getScheduleProgress(item);

    let statusColor = '#666';
    let statusText = 'Completed';
    let statusIcon = 'check-circle';

    if (progress.isPending) {
      statusColor = '#FF9800';
      statusText = 'Pending';
      statusIcon = 'schedule';
    } else if (progress.isActive) {
      statusColor = '#4CAF50';
      statusText = 'Active';
      statusIcon = 'play-circle-filled';
    }

    const startTime = ScheduleService.formatTime12Hour(item.startTime);
    const endTime = ScheduleService.formatTime12Hour(item.endTime);

    return (
      <TouchableOpacity
        style={[
          styles.scheduleRow,
          progress.isActive && styles.activeRow,
        ]}
        onPress={() => onSchedulePress?.(item)}
        activeOpacity={0.7}
      >
        <View style={styles.scheduleContent}>
          <View style={styles.scheduleHeader}>
            <View style={styles.timeContainer}>
              <Icon name="access-time" size={16} color="#666" />
              <Text style={styles.timeText}>
                {startTime} - {endTime}
              </Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: `${statusColor}15` }]}>
              <Icon name={statusIcon} size={14} color={statusColor} />
              <Text style={[styles.statusText, { color: statusColor }]}>
                {statusText}
              </Text>
            </View>
          </View>

          {progress.isActive && (
            <View style={styles.progressContainer}>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${progress.progress}%` },
                  ]}
                />
              </View>
              <Text style={styles.progressText}>
                {progress.remainingTime} remaining
              </Text>
            </View>
          )}

          {item.enableNotifications && (
            <View style={styles.notificationIndicator}>
              <Icon name="notifications-active" size={14} color="#2196F3" />
              <Text style={styles.notificationText}>Notifications enabled</Text>
            </View>
          )}
        </View>

        <View style={styles.actions}>
          {deletingScheduleId === item.id ? (
            <ActivityIndicator size="small" color="#D32F2F" />
          ) : (
            <>
              {(progress.isPending || progress.isActive) && onScheduleDelete && (
                <TouchableOpacity
                  onPress={() => onScheduleDelete(item.id)}
                  style={styles.deleteButton}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Icon name="delete" size={20} color="#D32F2F" />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => onSchedulePress?.(item)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Icon name="chevron-right" size={24} color="#666" />
              </TouchableOpacity>
            </>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Icon name="event-note" size={48} color="#BDBDBD" />
      <Text style={styles.emptyTitle}>No Schedules</Text>
      <Text style={styles.emptyText}>
        {loading ? 'Loading schedules...' : 'No schedules found. Create one to get started!'}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Recent Schedules</Text>
        {schedules.length > 0 && (
          <Text style={styles.count}>{schedules.length}</Text>
        )}
      </View>

      <FlatList
        data={schedules}
        renderItem={renderScheduleItem}
        keyExtractor={(item) => item.id}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={loading} onRefresh={onRefresh} />
          ) : undefined
        }
        ListEmptyComponent={renderEmpty}
        showsVerticalScrollIndicator={false}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#222',
  },
  count: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  list: {
    flex: 1,
  },
  listContent: {
    flexGrow: 1,
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  activeRow: {
    borderColor: '#4CAF50',
    borderWidth: 2,
    backgroundColor: '#F1F8F4',
  },
  scheduleContent: {
    flex: 1,
    marginRight: 12,
  },
  scheduleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  timeText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#222',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressContainer: {
    marginTop: 8,
  },
  progressBar: {
    height: 4,
    backgroundColor: '#E0E0E0',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: {
    height: 4,
    backgroundColor: '#4CAF50',
    borderRadius: 2,
  },
  progressText: {
    fontSize: 11,
    color: '#4CAF50',
    fontWeight: '500',
  },
  notificationIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  notificationText: {
    fontSize: 11,
    color: '#666',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deleteButton: {
    padding: 4,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#444',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 20,
  },
});
