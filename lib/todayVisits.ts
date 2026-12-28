import { and, asc, desc, eq, or, type SQL } from 'drizzle-orm';

import { db } from '@/db/client';
import { areas, customers, todayVisits } from '@/db/schema';
import { likeContains } from '@/lib/core/search';

export type TodayVisitStatus = 'pending' | 'done';

export type TodayVisitItem = {
  id: number;
  customerId: number;
  status: TodayVisitStatus;
  sortOrder: number;
  name: string;
  primaryMobile: string;
  areaName: string;
  areaNameGu: string | null;
};

export async function getTodayVisitCustomerIds(visitDate: string): Promise<Set<number>> {
  const rows = await db
    .select({ customerId: todayVisits.customerId })
    .from(todayVisits)
    .innerJoin(customers, eq(todayVisits.customerId, customers.id))
    .where(and(eq(todayVisits.visitDate, visitDate), eq(customers.isDeleted, false)));
  return new Set(rows.map((r) => r.customerId));
}

export async function toggleTodayVisit(customerId: number, visitDate: string): Promise<'added' | 'removed'> {
  return db.transaction((tx) => {
    const existing = tx
      .select({ id: todayVisits.id })
      .from(todayVisits)
      .where(and(eq(todayVisits.customerId, customerId), eq(todayVisits.visitDate, visitDate)))
      .get();

    if (existing) {
      tx.delete(todayVisits).where(eq(todayVisits.id, existing.id)).run();
      return 'removed' as const;
    }

    const maxRow = tx
      .select({ sortOrder: todayVisits.sortOrder })
      .from(todayVisits)
      .where(eq(todayVisits.visitDate, visitDate))
      .orderBy(desc(todayVisits.sortOrder))
      .get();
    const nextSortOrder = (maxRow?.sortOrder ?? -1) + 1;

    tx.insert(todayVisits)
      .values({
        customerId,
        visitDate,
        status: 'pending',
        sortOrder: nextSortOrder,
        createdAt: new Date().toISOString(),
      })
      .run();
    return 'added' as const;
  });
}

export async function getTodayVisits(visitDate: string, query?: string): Promise<TodayVisitItem[]> {
  const conditions: SQL[] = [eq(todayVisits.visitDate, visitDate), eq(customers.isDeleted, false)];
  const q = query?.trim();
  if (q) {
    const searchCondition = or(likeContains(customers.name, q), likeContains(areas.name, q));
    if (searchCondition) conditions.push(searchCondition);
  }

  const rows = await db
    .select({
      id: todayVisits.id,
      customerId: todayVisits.customerId,
      status: todayVisits.status,
      sortOrder: todayVisits.sortOrder,
      name: customers.name,
      primaryMobile: customers.primaryMobile,
      areaName: areas.name,
      areaNameGu: areas.nameGu,
    })
    .from(todayVisits)
    .innerJoin(customers, eq(todayVisits.customerId, customers.id))
    .innerJoin(areas, eq(customers.areaId, areas.id))
    .where(and(...conditions))
    .orderBy(asc(todayVisits.sortOrder));

  return rows.map((r) => ({ ...r, status: r.status === 'done' ? 'done' : 'pending' }));
}

export async function updateTodayVisitStatus(id: number, status: TodayVisitStatus): Promise<void> {
  await db.update(todayVisits).set({ status }).where(eq(todayVisits.id, id));
}

export async function removeTodayVisit(id: number): Promise<void> {
  await db.delete(todayVisits).where(eq(todayVisits.id, id));
}

export async function reorderTodayVisit(visitDate: string, id: number, direction: 'up' | 'down'): Promise<void> {
  db.transaction((tx) => {
    const rows = tx
      .select({ id: todayVisits.id, sortOrder: todayVisits.sortOrder })
      .from(todayVisits)
      .where(eq(todayVisits.visitDate, visitDate))
      .orderBy(asc(todayVisits.sortOrder))
      .all();

    const index = rows.findIndex((r) => r.id === id);
    if (index === -1) return;
    const swapIndex = direction === 'up' ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= rows.length) return;

    const current = rows[index];
    const swap = rows[swapIndex];

    tx.update(todayVisits).set({ sortOrder: swap.sortOrder }).where(eq(todayVisits.id, current.id)).run();
    tx.update(todayVisits).set({ sortOrder: current.sortOrder }).where(eq(todayVisits.id, swap.id)).run();
  });
}
