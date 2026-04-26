import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export const initializeNotificationChannel = async () => {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('medication-reminders', {
      name: '用药提醒',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'default',
      vibrationPattern: [0, 250, 250, 250],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }
};

export const requestNotificationPermissions = async (): Promise<boolean> => {
  const settings = await Notifications.getPermissionsAsync();
  if (settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.AUTHORIZED) {
    return true;
  }
  const req = await Notifications.requestPermissionsAsync();
  return !!req.granted || req.ios?.status === Notifications.IosAuthorizationStatus.AUTHORIZED;
};

export interface DailyReminder {
  id: string;
  hour: number;
  minute: number;
  title: string;
  body: string;
  data?: Record<string, any>;
}

/**
 * 安排每天固定时间的提醒（支持多个时间点）
 */
export const scheduleDailyReminder = async (reminder: DailyReminder): Promise<string> => {
  const notificationId = await Notifications.scheduleNotificationAsync({
    content: {
      title: reminder.title,
      body: reminder.body,
      data: { ...(reminder.data || {}), tag: 'medicationReminder' },
      sound: 'default',
      priority: Notifications.AndroidNotificationPriority.MAX,
      categoryIdentifier: Platform.OS === 'ios' ? 'medication-reminders' : undefined,
    },
    trigger: {
      type: 'daily',
      hour: reminder.hour,
      minute: reminder.minute,
      repeats: true,
    },
  });
  return notificationId;
};

export const cancelNotification = async (notificationId: string) => {
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch (e) {
    console.log('取消通知失败:', e);
  }
};

export const cancelAllNotifications = async () => {
  await Notifications.cancelAllScheduledNotificationsAsync();
};