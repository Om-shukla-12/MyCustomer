import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const settings = new Map<string, string>();
  return {
    settings,
    platformOS: 'android' as 'android' | 'ios' | 'web',
    permissionGranted: true,
    scheduled: new Map<string, { identifier: string; content: unknown; trigger: unknown }>(),
    productById: new Map<number, {
      id: number;
      productName: string;
      customerName: string;
      salePrice: number;
      paid: number;
      nextFollowUpDate: string | null;
    }>(),
    productsList: [] as {
      id: number;
      productName: string;
      customerName: string;
      salePrice: number;
      paid: number;
      nextFollowUpDate: string | null;
    }[],
    setNotificationHandler: vi.fn(),
    setNotificationChannelAsync: vi.fn(async () => null),
    getPermissionsAsync: vi.fn(async () => ({ granted: mocks.permissionGranted })),
    requestPermissionsAsync: vi.fn(async () => ({ granted: mocks.permissionGranted })),
    scheduleNotificationAsync: vi.fn(
      async (req: { identifier?: string; content: unknown; trigger: unknown }) => {
        const id = req.identifier ?? `auto-${mocks.scheduled.size + 1}`;
        mocks.scheduled.set(id, { identifier: id, content: req.content, trigger: req.trigger });
        return id;
      }
    ),
    cancelScheduledNotificationAsync: vi.fn(async (id: string) => {
      mocks.scheduled.delete(id);
    }),
    getAllScheduledNotificationsAsync: vi.fn(async () => Array.from(mocks.scheduled.values())),
  };
});

vi.mock('react-native', () => ({
  Platform: {
    get OS() {
      return mocks.platformOS;
    },
  },
}));

vi.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  AndroidNotificationPriority: { HIGH: 'high' },
  SchedulableTriggerInputTypes: { DATE: 'date', TIME_INTERVAL: 'timeInterval' },
  setNotificationHandler: mocks.setNotificationHandler,
  setNotificationChannelAsync: mocks.setNotificationChannelAsync,
  getPermissionsAsync: mocks.getPermissionsAsync,
  requestPermissionsAsync: mocks.requestPermissionsAsync,
  scheduleNotificationAsync: mocks.scheduleNotificationAsync,
  cancelScheduledNotificationAsync: mocks.cancelScheduledNotificationAsync,
  getAllScheduledNotificationsAsync: mocks.getAllScheduledNotificationsAsync,
}));

vi.mock('@/lib/settings', () => ({
  getSetting: vi.fn(async (key: string) => mocks.settings.get(key) ?? null),
  setSetting: vi.fn(async (key: string, value: string) => {
    mocks.settings.set(key, value);
  }),
}));

vi.mock('@/lib/salesQueries', () => ({
  getProductById: vi.fn(async (id: number) => mocks.productById.get(id) ?? null),
  getProducts: vi.fn(async () => mocks.productsList),
}));

import {
  extractProductIdFromNotificationData,
  rescheduleAllFollowUpNotifications,
  sendTestFollowUpNotification,
  syncProductFollowUpNotification,
} from '@/services/followUpNotifications';

function futureIsoDate(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

describe('followUpNotifications service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.platformOS = 'android';
    mocks.permissionGranted = true;
    mocks.settings.clear();
    mocks.scheduled.clear();
    mocks.productById.clear();
    mocks.productsList = [];
  });

  it('schedules a HIGH-importance Android notification for an unpaid future follow-up', async () => {
    const dueDate = futureIsoDate(3);
    mocks.productById.set(7, {
      id: 7,
      productName: 'AC Split 1.5T',
      customerName: 'Ramesh Patel',
      salePrice: 30000,
      paid: 10000,
      nextFollowUpDate: dueDate,
    });

    const result = await syncProductFollowUpNotification(7, { requestPermission: true });

    expect(result.scheduled).toBe(true);
    expect(mocks.setNotificationChannelAsync).toHaveBeenCalledWith(
      'follow-up-reminders',
      expect.objectContaining({ importance: 4, sound: 'default' })
    );
    expect(mocks.scheduled.has('follow-up-product-7')).toBe(true);
    const saved = mocks.scheduled.get('follow-up-product-7');
    expect(saved?.content).toEqual(
      expect.objectContaining({
        title: 'Follow-up due: Ramesh Patel',
        body: 'AC Split 1.5T • ₹20,000 due — tap to send WhatsApp or SMS',
        data: { type: 'follow-up', productId: 7 },
      })
    );
    expect(saved?.trigger).toEqual(
      expect.objectContaining({
        type: 'date',
        channelId: 'follow-up-reminders',
      })
    );
  });

  it('cancels existing notification when product becomes fully paid', async () => {
    mocks.scheduled.set('follow-up-product-7', {
      identifier: 'follow-up-product-7',
      content: {},
      trigger: {},
    });
    mocks.productById.set(7, {
      id: 7,
      productName: 'AC Split 1.5T',
      customerName: 'Ramesh Patel',
      salePrice: 30000,
      paid: 30000,
      nextFollowUpDate: futureIsoDate(3),
    });

    const result = await syncProductFollowUpNotification(7);

    expect(result).toEqual({ scheduled: false, reason: 'paid' });
    expect(mocks.scheduled.has('follow-up-product-7')).toBe(false);
  });

  it('skips cleanly when permission is denied or platform is web', async () => {
    mocks.permissionGranted = false;
    mocks.productById.set(8, {
      id: 8,
      productName: 'Fridge',
      customerName: 'Meera',
      salePrice: 18000,
      paid: 0,
      nextFollowUpDate: futureIsoDate(2),
    });

    expect(await syncProductFollowUpNotification(8, { requestPermission: true })).toEqual({
      scheduled: false,
      reason: 'no-permission',
    });

    mocks.platformOS = 'web';
    expect(await syncProductFollowUpNotification(8, { requestPermission: true })).toEqual({
      scheduled: false,
      reason: 'web',
    });
    expect(await sendTestFollowUpNotification()).toBe(false);
  });

  it('reschedules only unpaid future items and keeps unrelated notifications untouched', async () => {
    mocks.scheduled.set('other-notification', {
      identifier: 'other-notification',
      content: {},
      trigger: {},
    });
    mocks.scheduled.set('follow-up-product-999', {
      identifier: 'follow-up-product-999',
      content: {},
      trigger: {},
    });
    mocks.productsList = [
      {
        id: 1,
        productName: 'TV',
        customerName: 'A',
        salePrice: 20000,
        paid: 5000,
        nextFollowUpDate: futureIsoDate(2),
      },
      {
        id: 2,
        productName: 'Washer',
        customerName: 'B',
        salePrice: 15000,
        paid: 15000,
        nextFollowUpDate: futureIsoDate(2),
      },
      {
        id: 3,
        productName: 'Cooler',
        customerName: 'C',
        salePrice: 9000,
        paid: 0,
        nextFollowUpDate: futureIsoDate(-2),
      },
    ];

    const count = await rescheduleAllFollowUpNotifications();

    expect(count).toBe(1);
    expect(mocks.scheduled.has('other-notification')).toBe(true);
    expect(mocks.scheduled.has('follow-up-product-999')).toBe(false);
    expect(mocks.scheduled.has('follow-up-product-1')).toBe(true);
    expect(mocks.scheduled.has('follow-up-product-2')).toBe(false);
    expect(mocks.scheduled.has('follow-up-product-3')).toBe(false);
  });

  it('schedules a 2-second test notification and parses deep-link payload safely', async () => {
    expect(await sendTestFollowUpNotification()).toBe(true);
    const [testNotif] = Array.from(mocks.scheduled.values());
    expect(testNotif?.trigger).toEqual(
      expect.objectContaining({
        type: 'timeInterval',
        seconds: 2,
        channelId: 'follow-up-reminders',
      })
    );

    expect(extractProductIdFromNotificationData({ type: 'follow-up', productId: 42 })).toBe(42);
    expect(extractProductIdFromNotificationData({ type: 'follow-up', productId: '15' })).toBe(15);
    expect(extractProductIdFromNotificationData({ type: 'follow-up-test' })).toBeNull();
    expect(extractProductIdFromNotificationData({ type: 'follow-up', productId: -1 })).toBeNull();
    expect(extractProductIdFromNotificationData(null)).toBeNull();
  });
});
