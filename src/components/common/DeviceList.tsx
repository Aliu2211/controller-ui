import React from 'react';
import {View, StyleSheet, FlatList} from 'react-native';
import {Text} from 'react-native-paper';
import {Device} from '../../types';
import DeviceCard from './DeviceCard';

interface DeviceListProps {
  devices: Device[];
  onDevicePress?: (device: Device) => void;
  emptyMessage?: string;
}

const DeviceList: React.FC<DeviceListProps> = ({
  devices,
  onDevicePress,
  emptyMessage = 'No devices found',
}) => {
  const renderDevice = ({item}: {item: Device}) => (
    <DeviceCard
      device={item}
      onPress={() => onDevicePress?.(item)}
    />
  );

  if (devices.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>{emptyMessage}</Text>
      </View>
    );
  }

  return (
    <FlatList
      data={devices}
      renderItem={renderDevice}
      keyExtractor={item => item.id}
      style={styles.list}
      showsVerticalScrollIndicator={false}
    />
  );
};

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
});

export default DeviceList;
