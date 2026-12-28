import { describe, expect, it, vi } from 'vitest';

vi.mock('@/db/client', () => ({ db: {} }));
vi.mock('react-native', () => ({
  Platform: { OS: 'android' },
  Alert: { alert: vi.fn() },
  Linking: { canOpenURL: vi.fn(), openURL: vi.fn() },
}));

import { groupRowsByCanonicalPhone } from '@/lib/duplicates';

describe('lib/duplicates', () => {
  it('groups duplicate phone numbers across Indian 0 and +91 formats', () => {
    const groups = groupRowsByCanonicalPhone([
      { id: 1, name: 'Ramesh', subtitle: 'Rajkot', createdAt: '2026-01-01', phone: '9876543210' },
      { id: 2, name: 'Ramesh Patel', subtitle: 'Rajkot', createdAt: '2026-01-02', phone: '+91 98765 43210' },
      { id: 3, name: 'Ramesh P', subtitle: 'Surat', createdAt: '2026-01-03', phone: '09876543210' },
      { id: 4, name: 'Suresh', subtitle: 'Morbi', createdAt: '2026-01-04', phone: '9999988888' },
      { id: 5, name: 'Mahesh', subtitle: 'Morbi', createdAt: '2026-01-05', phone: '919999988888' },
      { id: 6, name: 'Unique', subtitle: 'Gondal', createdAt: '2026-01-06', phone: '9000011111' },
      { id: 7, name: 'Empty', subtitle: 'Gondal', createdAt: '2026-01-07', phone: 'abc' },
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0].phoneNumber).toBe('9876543210');
    expect(groups[0].items.map((i) => i.id)).toEqual([1, 2, 3]);
    expect(groups[1].phoneNumber).toBe('9999988888');
    expect(groups[1].items.map((i) => i.id)).toEqual([4, 5]);
  });
});
