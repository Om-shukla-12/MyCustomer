import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import {
  DEFAULT_FOLLOW_UP_HOUR,
  FOLLOW_UP_NOTIFICATIONS_ENABLED_KEY,
  FOLLOW_UP_NOTIFICATION_CHANNEL_ID,
  FOLLOW_UP_NOTIFICATION_HOUR_KEY,
  buildFollowUpNotificationContent,
  buildFollowUpNotificationId,
  computeFollowUpTriggerDate,
  normalizeFollowUpHour,
  type FollowUpReminderHour,
} from '@/lib/core/followUpSchedule';
import { getProductById, getProducts } from '@/lib/salesQueries';
import { getSetting, setSetting } from '@/lib/settings';

export type FollowUpNotificationConfig = {
  enabled: boolean;
  hour: FollowUpReminderHour;
};

export type FollowUpSyncResult =
  | { scheduled: true; triggerDate: Date }
  | { scheduled: false; reason: 'web' | 'disabled' | 'no-permission' | 'not-due' | 'paid' | 'missing' | 'error' };

let handlerConfigured = false;
let channelConfigured = false;

export function isNotificationsSupported(): boolean {
  return Platform.OS === 'android' || Platform.OS === 'ios';
}

export function configureNotificationHandler(): void {
  if (!isNotificationsSupported() || handlerConfigured) return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureFollowUpChannel(): Promise<void> {
  if (Platform.OS !== 'android' || channelConfigured) return;
  await Notifications.setNotificationChannelAsync(FOLLOW_UP_NOTIFICATION_CHANNEL_ID, {
    name: 'Follow-up reminders',
    description: 'Alerts shown in your notification bar on product follow-up dates.',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#15528f',
    sound: 'default',
    enableVibrate: true,
    showBadge: true,
  });
  channelConfigured = true;
}

export async function getFollowUpNotificationConfig(): Promise<FollowUpNotificationConfig> {
  const [enabledRaw, hourRaw] = await Promise.all([
    getSetting(FOLLOW_UP_NOTIFICATIONS_ENABLED_KEY),
    getSetting(FOLLOW_UP_NOTIFICATION_HOUR_KEY),
  ]);

  return {
    // Enabled by default once the user grants OS notification permission.
    enabled: enabledRaw !== 'false',
    hour: hourRaw ? normalizeFollowUpHour(hourRaw) : DEFAULT_FOLLOW_UP_HOUR,
  };
}

export async function setFollowUpNotificationsEnabled(enabled: boolean): Promise<void> {
  await setSetting(FOLLOW_UP_NOTIFICATIONS_ENABLED_KEY, enabled ? 'true' : 'false');
}

export async function setFollowUpNotificationHour(hour: FollowUpReminderHour): Promise<void> {
  await setSetting(FOLLOW_UP_NOTIFICATION_HOUR_KEY, String(normalizeFollowUpHour(hour)));
}

export async function hasFollowUpNotificationPermission(): Promise<boolean> {
  if (!isNotificationsSupported()) return false;
  try {
    const settings = await Notifications.getPermissionsAsync();
    return Boolean(settings.granted);
  } catch (err) {
    console.warn('Failed to check notification permission:', err);
    return false;
  }
}

export async function requestFollowUpNotificationPermission(): Promise<boolean> {
  if (!isNotificationsSupported()) return false;
  try {
    await ensureFollowUpChannel();
    const existing = await Notifications.getPermissionsAsync();
    if (existing.granted) return true;
    const requested = await Notifications.requestPermissionsAsync();
    return Boolean(requested.granted);
  } catch (err) {
    console.warn('Failed to request notification permission:', err);
    return false;
  }
}

export async function cancelProductFollowUpNotification(productId: number): Promise<void> {
  if (!isNotificationsSupported()) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(buildFollowUpNotificationId(productId));
  } catch (err) {
    console.warn('Failed to cancel follow-up notification:', err);
  }
}

export async function syncProductFollowUpNotification(
  productId: number,
  options?: { requestPermission?: boolean }
): Promise<FollowUpSyncResult> {
  if (!isNotificationsSupported()) return { scheduled: false, reason: 'web' };

  try {
    configureNotificationHandler();
    const config = await getFollowUpNotificationConfig();
    if (!config.enabled) {
      await cancelProductFollowUpNotification(productId);
      return { scheduled: false, reason: 'disabled' };
    }

    const granted = options?.requestPermission
      ? await requestFollowUpNotificationPermission()
      : await hasFollowUpNotificationPermission();
    if (!granted) {
      return { scheduled: false, reason: 'no-permission' };
    }

    await ensureFollowUpChannel();

    const product = await getProductById(productId);
    if (!product) {
      await cancelProductFollowUpNotification(productId);
      return { scheduled: false, reason: 'missing' };
    }

    const remaining = product.salePrice - product.paid;
    if (remaining <= 0) {
      await cancelProductFollowUpNotification(productId);
      return { scheduled: false, reason: 'paid' };
    }

    const triggerDate = computeFollowUpTriggerDate(product.nextFollowUpDate, config.hour);
    await cancelProductFollowUpNotification(productId);
    if (!triggerDate) {
      return { scheduled: false, reason: 'not-due' };
    }

    const content = buildFollowUpNotificationContent({
      productName: product.productName,
      customerName: product.customerName,
      amountDue: remaining,
    });

    await Notifications.scheduleNotificationAsync({
      identifier: buildFollowUpNotificationId(productId),
      content: {
        title: content.title,
        body: content.body,
        sound: 'default',
        priority: Notifications.AndroidNotificationPriority.HIGH,
        data: {
          type: 'follow-up',
          productId: product.id,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: FOLLOW_UP_NOTIFICATION_CHANNEL_ID,
      },
    });

    return { scheduled: true, triggerDate };
  } catch (err) {
    console.warn('Failed to sync follow-up notification:', err);
    return { scheduled: false, reason: 'error' };
  }
}

export async function cancelAllFollowUpNotifications(): Promise<void> {
  if (!isNotificationsSupported()) return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const targets = scheduled.filter((item) => item.identifier.startsWith('follow-up-product-'));
    await Promise.all(
      targets.map((item) => Notifications.cancelScheduledNotificationAsync(item.identifier))
    );
  } catch (err) {
    console.warn('Failed to cancel all follow-up notifications:', err);
  }
}

export async function rescheduleAllFollowUpNotifications(): Promise<number> {
  if (!isNotificationsSupported()) return 0;
  try {
    configureNotificationHandler();
    const config = await getFollowUpNotificationConfig();
    await cancelAllFollowUpNotifications();
    if (!config.enabled) return 0;

    const granted = await hasFollowUpNotificationPermission();
    if (!granted) return 0;

    await ensureFollowUpChannel();
    const items = await getProducts();
    let count = 0;

    for (const item of items) {
      const remaining = item.salePrice - item.paid;
      if (remaining <= 0 || !item.nextFollowUpDate) continue;
      const triggerDate = computeFollowUpTriggerDate(item.nextFollowUpDate, config.hour);
      if (!triggerDate) continue;

      const content = buildFollowUpNotificationContent({
        productName: item.productName,
        customerName: item.customerName,
        amountDue: remaining,
      });

      await Notifications.scheduleNotificationAsync({
        identifier: buildFollowUpNotificationId(item.id),
        content: {
          title: content.title,
          body: content.body,
          sound: 'default',
          priority: Notifications.AndroidNotificationPriority.HIGH,
          data: {
            type: 'follow-up',
            productId: item.id,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: triggerDate,
          channelId: FOLLOW_UP_NOTIFICATION_CHANNEL_ID,
        },
      });
      count += 1;
    }

    return count;
  } catch (err) {
    console.warn('Failed to reschedule follow-up notifications:', err);
    return 0;
  }
}

export async function sendTestFollowUpNotification(): Promise<boolean> {
  if (!isNotificationsSupported()) return false;
  const granted = await requestFollowUpNotificationPermission();
  if (!granted) return false;

  configureNotificationHandler();
  await ensureFollowUpChannel();

  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'MyCustomers reminder test',
      body: 'Follow-up alerts will appear right here in your notification bar.',
      sound: 'default',
      priority: Notifications.AndroidNotificationPriority.HIGH,
      data: { type: 'follow-up-test' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2,
      channelId: FOLLOW_UP_NOTIFICATION_CHANNEL_ID,
    },
  });
  return true;
}

export function extractProductIdFromNotificationData(data: unknown): number | null {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  if (record.type !== 'follow-up') return null;
  const id = Number(record.productId);
  return Number.isInteger(id) && id > 0 ? id : null;
}
