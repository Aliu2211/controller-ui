import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { CommunicationMethod, MQTTConnectionStatus } from '../../contexts/MQTTContext';

type ConnectionStatusProps = {
  status: MQTTConnectionStatus;
  method: CommunicationMethod;
  compact?: boolean;
};

const ConnectionStatus: React.FC<ConnectionStatusProps> = ({
  status,
  method,
  compact = false,
}) => {
  // Removed unused theme variable

  const getStatusConfig = () => {
    if (method === 'mqtt' && status === 'connected') {
      return {
        icon: 'wifi',
        color: '#10B981',
        text: compact ? 'MQTT' : 'Connected via MQTT',
        bgColor: '#ECFDF5',
      };
    }

    if (method === 'sms') {
      return {
        icon: 'cellphone',
        color: '#10B981',
        text: compact ? 'SMS' : 'Connected via SMS',
        bgColor: '#ECFDF5',
      };
    }

    if (method === 'hybrid') {
      if (status === 'connected') {
        return {
          icon: 'wifi',
          color: '#10B981',
          text: compact ? 'MQTT' : 'MQTT (SMS Backup)',
          bgColor: '#ECFDF5',
        };
      } else {
        return {
          icon: 'cellphone',
          color: '#F59E0B',
          text: compact ? 'SMS' : 'SMS Fallback',
          bgColor: '#FEF3C7',
        };
      }
    }

    // Disconnected state
    return {
      icon: 'wifi-off',
      color: '#EF4444',
      text: compact ? 'Offline' : 'Disconnected',
      bgColor: '#FEE2E2',
    };
  };

  const config = getStatusConfig();

  if (compact) {
    return (
      <View style={[styles.compactContainer, { backgroundColor: config.bgColor }]}>
        <Icon name={config.icon} size={12} color={config.color} />
        <Text style={[styles.compactText, { color: config.color }]}>
          {config.text}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: config.bgColor }]}>
      <Icon name={config.icon} size={16} color={config.color} />
      <Text style={[styles.text, { color: config.color }]}>
        {config.text}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '500',
    marginLeft: 4,
  },
  compactText: {
    fontSize: 10,
    fontWeight: '500',
    marginLeft: 2,
  },
});

export default ConnectionStatus;
