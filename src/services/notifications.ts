/**
 * Notification Service
 * Handles local push notifications for budget warnings
 */

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const NOTIFICATION_SETTINGS_KEY = '@srl/notification_settings';

interface NotificationSettings {
  budgetWarningsEnabled: boolean;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string; // HH:mm format
}

const DEFAULT_SETTINGS: NotificationSettings = {
  budgetWarningsEnabled: true,
  dailyReminderEnabled: false,
  dailyReminderTime: '20:00',
};

class NotificationService {
  private isInitialized = false;

  /**
   * Initialize notification service and request permissions
   */
  async initialize(): Promise<boolean> {
    try {
      // Configure notification handler
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });

      // Request permissions
      const { status: existingStatus } =
        await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.log('Notification permission not granted');
        return false;
      }

      // Configure for iOS
      if (Platform.OS === 'ios') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'default',
          importance: Notifications.AndroidImportance.DEFAULT,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#0a7ea4',
        });
      }

      this.isInitialized = true;
      return true;
    } catch (error) {
      console.error('Failed to initialize notifications:', error);
      return false;
    }
  }

  /**
   * Send a budget warning notification
   */
  async sendBudgetWarning(
    title: string,
    message: string
  ): Promise<string | null> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const settings = await this.getSettings();
    if (!settings.budgetWarningsEnabled) {
      return null;
    }

    try {
      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body: message,
          data: { type: 'budget_warning' },
          sound: true,
        },
        trigger: null, // Immediate
      });

      return notificationId;
    } catch (error) {
      console.error('Failed to send budget warning:', error);
      return null;
    }
  }

  /**
   * Send notification when budget is exceeded
   */
  async sendOverBudgetNotification(
    overspentAmount: number
  ): Promise<string | null> {
    return this.sendBudgetWarning(
      '預算超支警告',
      `本月支出已超過預算 $${overspentAmount.toLocaleString()}，請注意控制消費。`
    );
  }

  /**
   * Send notification when spending rate is too fast
   */
  async sendSpendingRateWarning(
    percentage: number
  ): Promise<string | null> {
    return this.sendBudgetWarning(
      '消費速度提醒',
      `本月已使用 ${percentage}% 的預算，消費速度高於預期，建議減緩支出。`
    );
  }

  /**
   * Schedule daily reminder notification
   */
  async scheduleDailyReminder(): Promise<string | null> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const settings = await this.getSettings();
    if (!settings.dailyReminderEnabled) {
      return null;
    }

    try {
      // Cancel existing daily reminder
      await this.cancelDailyReminder();

      // Parse reminder time
      const [hours, minutes] = settings.dailyReminderTime.split(':').map(Number);

      const notificationId = await Notifications.scheduleNotificationAsync({
        content: {
          title: '記帳提醒',
          body: '別忘了記錄今天的消費喔！',
          data: { type: 'daily_reminder' },
          sound: true,
        },
        trigger: {
          hour: hours,
          minute: minutes,
          repeats: true,
        },
      });

      await AsyncStorage.setItem('@srl/daily_reminder_id', notificationId);
      return notificationId;
    } catch (error) {
      console.error('Failed to schedule daily reminder:', error);
      return null;
    }
  }

  /**
   * Cancel daily reminder
   */
  async cancelDailyReminder(): Promise<void> {
    try {
      const existingId = await AsyncStorage.getItem('@srl/daily_reminder_id');
      if (existingId) {
        await Notifications.cancelScheduledNotificationAsync(existingId);
        await AsyncStorage.removeItem('@srl/daily_reminder_id');
      }
    } catch (error) {
      console.error('Failed to cancel daily reminder:', error);
    }
  }

  /**
   * Get notification settings
   */
  async getSettings(): Promise<NotificationSettings> {
    try {
      const json = await AsyncStorage.getItem(NOTIFICATION_SETTINGS_KEY);
      if (json) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(json) };
      }
      return DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  /**
   * Save notification settings
   */
  async saveSettings(settings: Partial<NotificationSettings>): Promise<void> {
    const current = await this.getSettings();
    const updated = { ...current, ...settings };
    await AsyncStorage.setItem(
      NOTIFICATION_SETTINGS_KEY,
      JSON.stringify(updated)
    );

    // Update daily reminder if needed
    if ('dailyReminderEnabled' in settings || 'dailyReminderTime' in settings) {
      if (updated.dailyReminderEnabled) {
        await this.scheduleDailyReminder();
      } else {
        await this.cancelDailyReminder();
      }
    }
  }

  /**
   * Cancel all notifications
   */
  async cancelAll(): Promise<void> {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await AsyncStorage.removeItem('@srl/daily_reminder_id');
  }
}

export const notificationService = new NotificationService();
