/**
 * Schedule Form Component
 * Handles date/time input and schedule creation with validation
 */

import React, { useState } from 'react';
import { View, StyleSheet, Platform, Alert } from 'react-native';
import { TextInput, Button, HelperText } from 'react-native-paper';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import * as ScheduleService from '../../services/scheduleService';

interface ScheduleFormProps {
  deviceId: string;
  isDisabled?: boolean;
  onScheduleCreated?: () => void;
}

export const ScheduleForm: React.FC<ScheduleFormProps> = ({
  deviceId,
  isDisabled = false,
  onScheduleCreated,
}) => {
  const [startDateTime, setStartDateTime] = useState('');
  const [endDateTime, setEndDateTime] = useState('');
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [pickerMode, setPickerMode] = useState<'date' | 'time'>('date');
  const [tempDate, setTempDate] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // Handle start input press
  const onStartInputPress = () => {
    if (isDisabled) {return;}
    setValidationErrors([]);
    setPickerMode('date');
    try {
      setTempDate(startDateTime ? ScheduleService.parseDateTime(startDateTime) : new Date());
    } catch {
      setTempDate(new Date());
    }
    setShowStartPicker(true);
  };

  // Handle end input press
  const onEndInputPress = () => {
    if (isDisabled) {return;}
    setValidationErrors([]);
    setPickerMode('date');
    try {
      setTempDate(endDateTime ? ScheduleService.parseDateTime(endDateTime) : new Date());
    } catch {
      setTempDate(new Date());
    }
    setShowEndPicker(true);
  };

  // Handle picker change
  const onPickerChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    if (event.type === 'dismissed') {
      setShowStartPicker(false);
      setShowEndPicker(false);
      return;
    }

    if (pickerMode === 'date' && selectedDate) {
      setTempDate(selectedDate);
      setPickerMode('time');
    } else if (pickerMode === 'time' && selectedDate && tempDate) {
      const finalDate = new Date(tempDate);
      finalDate.setHours(selectedDate.getHours());
      finalDate.setMinutes(selectedDate.getMinutes());

      if (showStartPicker) {
        setStartDateTime(ScheduleService.formatDateTime(finalDate));
        setShowStartPicker(false);
      } else if (showEndPicker) {
        setEndDateTime(ScheduleService.formatDateTime(finalDate));
        setShowEndPicker(false);
      }
      setPickerMode('date');
    }
  };

  // Handle schedule submission
  const handleSchedule = async () => {
    if (!deviceId || isLoading) {
      return;
    }

    // Clear previous errors
    setValidationErrors([]);

    // Validate inputs
    const validation = ScheduleService.validateSchedule(startDateTime, endDateTime);

    if (!validation.isValid) {
      setValidationErrors(validation.errors);
      Alert.alert('Invalid Schedule', validation.errors.join('\n'));
      return;
    }

    if (!validation.startDate || !validation.endDate) {
      return;
    }

    setIsLoading(true);
    try {
      await ScheduleService.createSchedule(
        deviceId,
        validation.startDate,
        validation.endDate,
        {
          enableNotifications: true,
        }
      );

      // Success feedback
      Alert.alert(
        'Schedule Created',
        `Drying session scheduled from ${ScheduleService.formatTime12Hour(validation.startDate)} to ${ScheduleService.formatTime12Hour(validation.endDate)}`,
        [
          {
            text: 'OK',
            onPress: () => {
              // Clear form
              setStartDateTime('');
              setEndDateTime('');
              setValidationErrors([]);
              // Notify parent
              onScheduleCreated?.();
            },
          },
        ]
      );
    } catch (error: any) {
      console.error('[ScheduleForm] Error creating schedule:', error);

      const errorMessage = error?.response?.data?.message ||
                          error?.response?.data?.error ||
                          error?.message ||
                          'Failed to create schedule. Please try again.';

      Alert.alert('Schedule Error', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const hasErrors = validationErrors.length > 0;

  return (
    <View style={styles.container}>
      <TextInput
        label="Start Date & Time"
        value={startDateTime}
        placeholder="YYYY-MM-DD HH:mm"
        style={[styles.input, isDisabled && styles.disabledInput]}
        mode="outlined"
        left={<TextInput.Icon icon="calendar" />}
        onFocus={onStartInputPress}
        onPressIn={onStartInputPress}
        showSoftInputOnFocus={false}
        disabled={isDisabled}
        editable={!isDisabled}
        error={hasErrors && !startDateTime}
      />

      <TextInput
        label="End Date & Time"
        value={endDateTime}
        placeholder="YYYY-MM-DD HH:mm"
        style={[styles.input, isDisabled && styles.disabledInput]}
        mode="outlined"
        left={<TextInput.Icon icon="calendar" />}
        onFocus={onEndInputPress}
        onPressIn={onEndInputPress}
        showSoftInputOnFocus={false}
        disabled={isDisabled}
        editable={!isDisabled}
        error={hasErrors && !endDateTime}
      />

      {hasErrors && (
        <HelperText type="error" visible={hasErrors} style={styles.errorText}>
          {validationErrors[0]}
        </HelperText>
      )}

      {showStartPicker && (
        <DateTimePicker
          value={tempDate || new Date()}
          mode={pickerMode}
          is24Hour={false}
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={onPickerChange}
        />
      )}

      {showEndPicker && (
        <DateTimePicker
          value={tempDate || new Date()}
          mode={pickerMode}
          is24Hour={false}
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          onChange={onPickerChange}
        />
      )}

      <Button
        mode="contained"
        style={[styles.button, isDisabled && styles.disabledButton]}
        labelStyle={styles.buttonLabel}
        onPress={handleSchedule}
        disabled={isDisabled || isLoading}
        loading={isLoading}
      >
        {isLoading ? 'Creating Schedule...' : 'Schedule Custom Time'}
      </Button>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  input: {
    marginBottom: 16,
    backgroundColor: '#fff',
  },
  disabledInput: {
    backgroundColor: '#f5f5f5',
    opacity: 0.6,
  },
  button: {
    borderRadius: 8,
    paddingVertical: 4,
    backgroundColor: '#2196F3',
  },
  disabledButton: {
    backgroundColor: '#E0E0E0',
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
  errorText: {
    marginTop: -12,
    marginBottom: 8,
    fontSize: 13,
  },
});
