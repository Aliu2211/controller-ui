import React, { useCallback, useState, useMemo, useEffect } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Alert,
  RefreshControl,
  SectionList,
  ActivityIndicator,
} from 'react-native';
import { Text, IconButton, Button, Card, Searchbar, Menu } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialIcons';
import MCIcon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import { useNotifications } from '../../hooks/useNotifications';
import { useNotification } from './useNotification';
import { groupNotificationsByDate, formatNotificationTime } from '../../utils/notificationUtils';
import * as ScheduleService from '../../services/scheduleService';

// Change this value to swap the header menu icon. Examples: 'dots-horizontal', 'dots-vertical', 'dots-vertical-circle', 'dots-horizontal-circle', 'dots-vertical-circle-outline'
const HEADER_MENU_ICON = 'dots-horizontal';

const NotificationIcon = ({ item }: { item: any }) => {
  // Derive a reliable notification type: prefer explicit `item.type` when valid,
  // otherwise infer from title/message. This fixes cases where remote payloads
  // don't include a `type` and many items defaulted to 'cover'.
  const { type, title = '', message = '' } = item || {};
  const text = (title + ' ' + message).toLowerCase();

  const inferredType = (() => {
    if (typeof type === 'string' && ['rain', 'humidity', 'cover', 'schedule', 'error'].includes(type)) {
      return type;
    }
    if (text.includes('schedule') || text.includes('session') || text.includes('drying')) {
      return 'schedule';
    }
    if (text.includes('rain') || text.includes('precip')) {
      return 'rain';
    }
    if (text.includes('humid')) {
      return 'humidity';
    }
    if (text.includes('error') || text.includes('failed') || text.includes('alert')) {
      return 'error';
    }
    if (text.includes('cover') || text.includes('shield') || text.includes('locked')) {
      return 'cover';
    }
    return 'default';
  })();

  let iconName = 'notifications-none';
  let iconColor = '#616161';
  let bgColor = '#F5F5F5';

  switch (inferredType) {
    case 'rain':
      iconName = 'umbrella';
      iconColor = '#01579B';
      bgColor = '#E1F5FE';
      break;
    case 'humidity':
      iconName = 'opacity';
      iconColor = '#0288D1';
      bgColor = '#E1F5FE';
      break;
    case 'cover':
      iconName = 'security';
      iconColor = '#2E7D32';
      bgColor = '#E8F5E9';
      break;
    case 'schedule':
      iconName = 'timer';
      iconColor = '#EF6C00';
      bgColor = '#FFF3E0';
      break;
    case 'error':
      iconName = 'error-outline';
      iconColor = '#C62828';
      bgColor = '#FFEBEE';
      break;
    default:
      iconName = 'notifications-none';
      iconColor = '#616161';
      bgColor = '#F5F5F5';
  }

  return (
    <View style={[styles.iconCircle, { backgroundColor: bgColor }]}>
      <Icon name={iconName} size={20} color={iconColor} />
      {__DEV__ && (
        <Text style={styles.debugIconName}>{inferredType} → {iconName}</Text>
      )}
    </View>
  );
};

const NotificationsScreen = () => {
  const navigation = useNavigation();
  const {
    notifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAll,
    loading,
    refresh,
    unreadCount,
  } = useNotifications();
  // Hook that manages FCM registration and message listeners
  const { registerToken } = useNotification() as any;
  const [refreshing, setRefreshing] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [query, setQuery] = useState('');
  const [deviceId, setDeviceId] = useState<string | null>(null);

  // Load device ID on mount
  useEffect(() => {
    const loadDeviceId = async () => {
      try {
        const id = await ScheduleService.getOrCreateDeviceId();
        setDeviceId(id);
      } catch (error) {
        console.error('Failed to load device ID:', error);
      }
    };
    loadDeviceId();
  }, []);

  // Filtered and grouped
  const filtered = useMemo(() => {
    if (!query) {
      return notifications;
    }
    const q = query.toLowerCase();
    return notifications.filter(n => (n.title + ' ' + n.message).toLowerCase().includes(q));
  }, [notifications, query]);

  const sections = groupNotificationsByDate(filtered).map(group => ({ title: group.date, data: group.notifications }));

  const handleBack = () => {
    if (navigation.canGoBack()) {navigation.goBack();}
  };

  const handleDelete = (id: string) => {
    Alert.alert('Delete Notification', 'Are you sure you want to delete this notification?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteNotification(id) },
    ]);
  };

  const handleMarkAllRead = () => {
    if (!notifications || notifications.length === 0) { return; }
    Alert.alert('Mark all as read', 'Mark all notifications as read?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Mark All', onPress: () => markAllAsRead() },
    ]);
  };

  const handleClearAll = () => {
    if (notifications.length === 0) {return;}

    Alert.alert('Clear All', 'Are you sure you want to clear all notifications?', [
      {text: 'Cancel', style: 'cancel'},
      {text: 'Clear All', style: 'destructive', onPress: clearAll},
    ]);
  };

  const openMenu = () => setMenuVisible(true);
  const closeMenu = () => setMenuVisible(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  const renderItem = ({ item }: any) => (
    <Card style={[styles.cardItem, !item.read && styles.cardUnread]}>
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={() => {
          if (!item.read) {
            markAsRead(item.id);
          }
          // show details
          Alert.alert(item.title, item.message, [{ text: 'OK' }]);
        }}
        onLongPress={() => {
          Alert.alert('Notification', undefined, [
            { text: item.read ? 'Mark as unread' : 'Mark as read', onPress: () => { if (!item.read) { markAsRead(item.id); } else { /* no-op for now */ } } },
            { text: 'Delete', style: 'destructive', onPress: () => handleDelete(item.id) },
            { text: 'Cancel', style: 'cancel' },
          ]);
        }}
        style={styles.cardTouchable}
      >
        <View style={styles.cardInner}>
          <NotificationIcon item={item} />
          <View style={styles.cardContent}>
            <View style={styles.cardTitleRow}>
              <Text style={[styles.notificationTitle, !item.read && styles.notificationTitleUnread]} numberOfLines={1}>{item.title}</Text>
              <Text style={styles.notificationTime}>{formatNotificationTime(item.timestamp)}</Text>
            </View>
            <Text style={styles.notificationMessage} numberOfLines={2}>{item.message}</Text>
          </View>
          <IconButton icon="close" size={20} onPress={() => handleDelete(item.id)} />
        </View>
      </TouchableOpacity>
    </Card>
  );

  const renderSectionHeader = ({section: {title}}: any) => (
    <View style={styles.sectionHeader}><Text style={styles.sectionHeaderText}>{title}</Text></View>
  );

  const handleCopyDeviceId = () => {
    if (deviceId) {
      Alert.alert('Device ID', deviceId, [
        { text: 'OK' },
      ]);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerCompact}>
        <TouchableOpacity onPress={handleBack} style={styles.backButton}>
          <MCIcon name="arrow-back" size={22} color="#37474F" />
        </TouchableOpacity>

        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle}>Notifications</Text>
          <Text style={styles.headerSubtitle}>{notifications.length} total • {unreadCount} unread</Text>
        </View>

        <View>
          <TouchableOpacity onPress={() => { try { openMenu(); } catch (e) { console.error('Failed to open menu', e); Alert.alert('Error', 'Unable to open menu'); } }} style={styles.headerMenuButton}>
            <MCIcon name={HEADER_MENU_ICON} size={22} color="#37474F" />
          </TouchableOpacity>

          <Menu
            visible={menuVisible}
            onDismiss={closeMenu}
            anchor={<View />} // invisible anchor; TouchableOpacity opens the menu
          >
            <Menu.Item onPress={() => {
              try {
                closeMenu();
                handleMarkAllRead();
              } catch (e) {
                console.error('Mark all read failed', e);
                Alert.alert('Error', 'Failed to mark all as read');
              }
            }} title="Mark all read" disabled={unreadCount === 0} />

            <Menu.Item onPress={() => {
              try {
                closeMenu();
                handleClearAll();
              } catch (e) {
                console.error('Clear all failed', e);
                Alert.alert('Error', 'Failed to clear notifications');
              }
            }} title="Clear all" disabled={notifications.length === 0} />

            <Menu.Item onPress={() => {
              try {
                closeMenu();
                registerToken();
              } catch (e) {
                console.error('Register token failed', e);
                Alert.alert('Error', 'Failed to register for notifications');
              }
            }} title="Register for notifications" />
          </Menu>
        </View>
      </View>

      <Searchbar
        placeholder="Search notifications"
        value={query}
        onChangeText={setQuery}
        style={styles.searchBar}
      />

      {/* (Notification status UI removed) */}

      <SectionList
        sections={sections}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        contentContainerStyle={styles.sectionListContent}
        ListEmptyComponent={
          loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#2196F3" />
              <Text style={styles.loadingText}>Loading notifications...</Text>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Icon name="notifications-off" size={56} color="#BDBDBD" />
              <Text style={styles.emptyTitle}>No notifications</Text>
              <Text style={styles.emptyText}>You're all caught up. Enable notifications to receive alerts.</Text>
              <Button
                mode="contained"
                onPress={() => {
                  registerToken();
                }}
                style={styles.enableBtn}
              >
                Enable Notifications
              </Button>
            </View>
          )
        }
      />

      {/* Device ID Footer */}
      {deviceId && (
        <TouchableOpacity
          style={styles.deviceIdFooter}
          onPress={handleCopyDeviceId}
          activeOpacity={0.7}
        >
          <Icon name="devices" size={16} color="#607D8B" />
          <Text style={styles.deviceIdLabel}>Device ID:</Text>
          <Text style={styles.deviceIdText} numberOfLines={1}>
            {deviceId}
          </Text>
          <Icon name="info-outline" size={16} color="#607D8B" />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFF',
    height: 56,
    paddingHorizontal: 8,
    elevation: 2,
  },
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '500',
    flex: 1,
    textAlign: 'center',
  },
  clearAllBtn: {
    marginRight: 0,
  },
  clearAllLabel: {
    color: '#2196F3',
  },
  sectionHeader: {
    backgroundColor: '#F5F5F5',
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  sectionHeaderText: {
    fontSize: 14,
    color: '#888',
    fontWeight: 'bold',
  },
  notificationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  notificationContent: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 2,
  },
  notificationTitleUnread: {
    fontWeight: '700',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2196F3',
    marginLeft: 8,
  },
  notificationItemUnread: {
    backgroundColor: '#FFF8E1',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarIcon: {
    backgroundColor: '#fff',
  },
  cardItem: {
    marginHorizontal: 12,
    marginVertical: 6,
    elevation: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  cardTouchable: {
    padding: 12,
  },
  cardInner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  cardContent: {
    flex: 1,
    marginLeft: 12,
  },
  cardTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardUnread: {
    backgroundColor: '#FFF8E1',
  },
  headerCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#fff',
    elevation: 2,
  },
  headerTitleWrap: {
    flex: 1,
    alignItems: 'center',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#607D8B',
    marginTop: 2,
  },
  headerMenuButton: {
    padding: 6,
  },
  debugIconName: {
    position: 'absolute',
    bottom: -16,
    left: 0,
    right: 0,
    fontSize: 8,
    textAlign: 'center',
    color: '#999',
  },
  searchBar: {
    marginHorizontal: 12,
    marginVertical: 8,
  },
  emptyState: {
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 12,
    color: '#444',
  },

  headerCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadChip: {
    marginLeft: 6,
    backgroundColor: '#E3F2FD',
  },
  notificationMessage: {
    fontSize: 14,
    color: '#666',
  },
  notificationTime: {
    fontSize: 12,
    color: '#AAA',
    marginTop: 4,
  },
  emptyText: {
    textAlign: 'center',
    color: '#888',
    marginTop: 32,
    fontSize: 16,
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    fontSize: 14,
    color: '#666',
    marginTop: 16,
  },
  sectionListContent: {
    paddingBottom: 16,
    flexGrow: 1,
  },
  statusSection: {
    backgroundColor: '#FFF',
    margin: 16,
    padding: 16,
    borderRadius: 8,
    elevation: 2,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#333',
  },
  statusContent: {
    alignItems: 'center',
  },
  statusChip: {
    marginBottom: 12,
  },
  statusText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginBottom: 16,
  },
  enableBtn: {
    backgroundColor: '#4CAF50',
  },
  disableBtn: {
    borderColor: '#F44336',
  },
  retryBtn: {
    marginTop: 8,
  },
  enabledChipText: {
    color: '#4CAF50',
  },
  disabledChipText: {
    color: '#F44336',
  },
  disabledChipBorder: {
    borderColor: '#F44336',
  },
  deviceIdFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ECEFF1',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: '#CFD8DC',
    gap: 8,
  },
  deviceIdLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#455A64',
  },
  deviceIdText: {
    fontSize: 13,
    color: '#607D8B',
    fontFamily: 'monospace',
    flex: 1,
  },
});

export default NotificationsScreen;
