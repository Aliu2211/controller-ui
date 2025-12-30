/**
 * Schedule Progress Component
 * Displays progress bar and status for active schedule
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import * as ScheduleService from '../../services/scheduleService';

interface ScheduleProgressProps {
  schedule: ScheduleService.Schedule | null;
  onPress?: () => void;
}

export const ScheduleProgress: React.FC<ScheduleProgressProps> = ({ schedule, onPress }) => {
  const progress = schedule
    ? ScheduleService.getScheduleProgress(schedule)
    : {
        progress: 0,
        remainingTime: '--',
        elapsedTime: '--',
        progressIndicator: 'No active session',
        isActive: false,
      };

  const currentTime = ScheduleService.formatTime12Hour(new Date());
  const timezone = ScheduleService.getUserTimezone();

  return (
    <View style={styles.container}>
      <View style={styles.timeRow}>
        <Text style={styles.currentTime}>{currentTime}</Text>
        <Text style={styles.timezone}>{timezone}</Text>
      </View>

      <TouchableOpacity
        style={styles.progressRow}
        activeOpacity={0.8}
        onPress={onPress}
        disabled={!schedule}
      >
        {schedule ? (
          <>
            <Text style={styles.progressLabel}>Elapsed: {progress.elapsedTime}</Text>
            <Text style={styles.progressLabel}>Remaining: {progress.remainingTime}</Text>
          </>
        ) : (
          <>
            <Text style={styles.progressLabel}>No active session</Text>
            <Text style={styles.progressLabel}>--:--</Text>
          </>
        )}
      </TouchableOpacity>

      <View style={styles.progressBarBg}>
        <View
          style={[
            styles.progressBar,
            {
              width: `${progress.progress}%`,
              backgroundColor: progress.isActive ? '#4CAF50' : '#222',
            },
          ]}
        />
      </View>

      <Text style={[styles.progressIndicator, progress.isActive && styles.activeIndicator]}>
        {schedule ? `${Math.round(progress.progress)}% • ${progress.progressIndicator}` : progress.progressIndicator}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  currentTime: {
    color: '#90A4AE',
    fontSize: 16,
    fontWeight: '500',
  },
  timezone: {
    color: '#B0BEC5',
    fontSize: 12,
    fontWeight: '400',
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F8F9FA',
    borderRadius: 8,
  },
  progressLabel: {
    color: '#222',
    fontSize: 13,
    fontWeight: '500',
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    marginBottom: 8,
    overflow: 'hidden',
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
    transition: 'width 0.3s ease',
  },
  progressIndicator: {
    textAlign: 'center',
    color: '#666',
    fontSize: 14,
    marginBottom: 4,
    fontStyle: 'italic',
  },
  activeIndicator: {
    color: '#4CAF50',
    fontWeight: '500',
  },
});
