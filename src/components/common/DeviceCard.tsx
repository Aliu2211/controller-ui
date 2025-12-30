import React from 'react';
import {View, StyleSheet} from 'react-native';
import {Card, Title, Paragraph, Chip} from 'react-native-paper';
import {Device} from '../../types';
import {formatTemperature, formatHumidity, getDeviceStatusColor} from '../../utils';

interface DeviceCardProps {
  device: Device;
  onPress?: () => void;
}

const DeviceCard: React.FC<DeviceCardProps> = ({device, onPress}) => {
  const statusColor = getDeviceStatusColor(device.status);

  return (
    <Card style={styles.card} onPress={onPress}>
      <Card.Content>
        <View style={styles.header}>
          <Title style={styles.title}>{device.name}</Title>
          <Chip
            mode="outlined"
            style={[styles.statusChip, {borderColor: statusColor}]}
            textStyle={{color: statusColor}}>
            {device.status}
          </Chip>
        </View>

        <Paragraph style={styles.type}>Type: {device.type}</Paragraph>

        {device.temperature !== undefined && (
          <View style={styles.sensorRow}>
            <Paragraph>Temperature: {formatTemperature(device.temperature)}</Paragraph>
          </View>
        )}

        {device.humidity !== undefined && (
          <View style={styles.sensorRow}>
            <Paragraph>Humidity: {formatHumidity(device.humidity)}</Paragraph>
          </View>
        )}

        <Paragraph style={styles.lastUpdate}>
          Last update: {device.lastUpdate.toLocaleTimeString()}
        </Paragraph>
      </Card.Content>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    margin: 8,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 18,
    flex: 1,
  },
  statusChip: {
    marginLeft: 8,
  },
  type: {
    color: '#666',
    marginBottom: 8,
  },
  sensorRow: {
    marginVertical: 2,
  },
  lastUpdate: {
    fontSize: 12,
    color: '#999',
    marginTop: 8,
  },
});

export default DeviceCard;
