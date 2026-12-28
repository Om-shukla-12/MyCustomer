import { and, eq, inArray, ne, or, sql, type SQL } from 'drizzle-orm';

import { db } from '@/db/client';
import { businessCategories, businessContactNumbers, businessContacts } from '@/db/schema';
import { likeContains } from '@/lib/core/search';
import { normalizePhone } from '@/lib/phone';

function phoneMatchCandidates(normalized: string): string[] {
  if (normalized.length === 10) {
    return [normalized, `0${normalized}`, `91${normalized}`, `0091${normalized}`];
  }
  return [normalized];
}

export async function getLastBusinessUpdateTimestamp(): Promise<string | null> {
  const rows = await db.select({ max: sql<string | null>`max(${businessContacts.updatedAt})` }).from(businessContacts);
  return rows[0]?.max ?? null;
}

export async function getActiveBusinessContactCount(): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)` })
    .from(businessContacts)
    .where(eq(businessContacts.isDeleted, false));
  return rows[0]?.count ?? 0;
}

export async function clearAllBusinessContacts(): Promise<number> {
  const rows = await db
    .update(businessContacts)
    .set({ isDeleted: true, updatedAt: new Date().toISOString() })
    .where(eq(businessContacts.isDeleted, false))
    .returning({ id: businessContacts.id });
  return rows.length;
}

export type BusinessCategory = { id: number; name: string };
export type BusinessCategoryWithCount = { id: number; name: string; count: number };

export type BusinessContactListItem = {
  id: number;
  name: string;
  primaryNumber: string;
  categoryName: string;
};

export type BusinessContactDetail = {
  id: number;
  name: string;
  categoryId: number;
  categoryName: string;
  primaryNumber: string;
  notes: string | null;
  numbers: { id: number; phoneNumber: string; label: string }[];
};

export type BusinessContactFormInput = {
  id?: number;
  name: string;
  categoryName: string;
  primaryNumber: string;
  notes?: string;
  numbers: { phoneNumber: string; label: string }[];
};

const listColumns = {
  id: businessContacts.id,
  name: businessContacts.name,
  primaryNumber: businessContacts.primaryNumber,
  categoryName: businessCategories.name,
};

export async function getBusinessCategories(): Promise<BusinessCategory[]> {
  return db
    .select({ id: businessCategories.id, name: businessCategories.name })
    .from(businessCategories)
    .orderBy(businessCategories.name);
}

export async function getBusinessContacts(query?: string, categoryId?: number): Promise<BusinessContactListItem[]> {
  const conditions: SQL[] = [eq(businessContacts.isDeleted, false)];
  if (categoryId) conditions.push(eq(businessContacts.categoryId, categoryId));

  const q = query?.trim();
  if (q) {
    const clauses: SQL[] = [likeContains(businessContacts.name, q), likeContains(businessCategories.name, q)];
    const digits = normalizePhone(q);
    if (digits.length > 0) {
      clauses.push(likeContains(businessContacts.primaryNumber, digits));
    }
    const searchCondition = or(...clauses);
    if (searchCondition) conditions.push(searchCondition);
  }

  return db
    .select(listColumns)
    .from(businessContacts)
    .innerJoin(businessCategories, eq(businessContacts.categoryId, businessCategories.id))
    .where(and(...conditions))
    .orderBy(businessContacts.name);
}

export async function getBusinessContactById(id: number): Promise<BusinessContactDetail | null> {
  const row = await db.query.businessContacts.findFirst({
    where: eq(businessContacts.id, id),
    with: { category: true, numbers: true },
  });
  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    primaryNumber: row.primaryNumber,
    notes: row.notes,
    numbers: row.numbers.map((n) => ({ id: n.id, phoneNumber: n.phoneNumber, label: n.label })),
  };
}

function normalizeCategoryKey(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

async function findOrCreateCategory(rawName: string): Promise<number> {
  const name = rawName.trim().replace(/\s+/g, ' ');
  const key = normalizeCategoryKey(rawName);
  const all = await db.select().from(businessCategories);
  const match = all.find((c) => normalizeCategoryKey(c.name) === key);
  if (match) return match.id;

  const [inserted] = await db.insert(businessCategories).values({ name }).returning({ id: businessCategories.id });
  return inserted.id;
}

export async function findDuplicateBusinessContactByPhone(
  rawPhone: string,
  excludeId?: number
): Promise<{ id: number; name: string } | null> {
  const normalized = normalizePhone(rawPhone);
  if (normalized.length < 10) return null;

  const rows = await db
    .select({ id: businessContacts.id, name: businessContacts.name })
    .from(businessContacts)
    .where(
      and(
        inArray(businessContacts.primaryNumber, phoneMatchCandidates(normalized)),
        eq(businessContacts.isDeleted, false),
        excludeId ? ne(businessContacts.id, excludeId) : undefined
      )
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function saveBusinessContact(input: BusinessContactFormInput): Promise<number> {
  const categoryId = await findOrCreateCategory(input.categoryName);
  const normalizedPrimary = normalizePhone(input.primaryNumber);
  const now = new Date().toISOString();
  const validNumbers = input.numbers.filter((n) => n.phoneNumber.trim() && n.label.trim());

  return db.transaction((tx) => {
    let contactId: number;

    if (input.id) {
      tx.update(businessContacts)
        .set({
          name: input.name.trim(),
          categoryId,
          primaryNumber: normalizedPrimary,
          notes: input.notes?.trim() || null,
          updatedAt: now,
        })
        .where(eq(businessContacts.id, input.id))
        .run();
      contactId = input.id;
      tx.delete(businessContactNumbers).where(eq(businessContactNumbers.businessContactId, contactId)).run();
    } else {
      const inserted = tx
        .insert(businessContacts)
        .values({
          name: input.name.trim(),
          categoryId,
          primaryNumber: normalizedPrimary,
          notes: input.notes?.trim() || null,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: businessContacts.id })
        .get();
      if (!inserted) {
        throw new Error('Failed to create business contact record.');
      }
      contactId = inserted.id;
    }

    if (validNumbers.length > 0) {
      tx.insert(businessContactNumbers)
        .values(
          validNumbers.map((n) => ({
            businessContactId: contactId,
            phoneNumber: normalizePhone(n.phoneNumber),
            label: n.label.trim(),
          }))
        )
        .run();
    }

    return contactId;
  });
}

export async function softDeleteBusinessContact(id: number): Promise<void> {
  await db
    .update(businessContacts)
    .set({ isDeleted: true, updatedAt: new Date().toISOString() })
    .where(eq(businessContacts.id, id));
}

export async function restoreBusinessContact(id: number): Promise<void> {
  await db
    .update(businessContacts)
    .set({ isDeleted: false, updatedAt: new Date().toISOString() })
    .where(eq(businessContacts.id, id));
}

export async function getUsedLabels(): Promise<string[]> {
  const rows = await db.selectDistinct({ label: businessContactNumbers.label }).from(businessContactNumbers);
  return rows.map((r) => r.label).sort((a, b) => a.localeCompare(b));
}

export async function getBusinessCategoriesWithCounts(): Promise<BusinessCategoryWithCount[]> {
  return db
    .select({
      id: businessCategories.id,
      name: businessCategories.name,
      count: sql<number>`count(${businessContacts.id})`,
    })
    .from(businessCategories)
    .leftJoin(
      businessContacts,
      and(eq(businessContacts.categoryId, businessCategories.id), eq(businessContacts.isDeleted, false))
    )
    .groupBy(businessCategories.id)
    .orderBy(businessCategories.name);
}

export async function getAllBusinessContactsForExport(): Promise<BusinessContactDetail[]> {
  const rows = await db.query.businessContacts.findMany({
    where: eq(businessContacts.isDeleted, false),
    with: { category: true, numbers: true },
    orderBy: (fields, { asc }) => [asc(fields.name)],
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    primaryNumber: row.primaryNumber,
    notes: row.notes,
    numbers: row.numbers.map((n) => ({ id: n.id, phoneNumber: n.phoneNumber, label: n.label })),
  }));
}

export type BusinessImportStrategy = 'skip' | 'update' | 'createNew';
export type BusinessImportRowInput = {
  name: string;
  categoryName: string;
  primaryNumber: string;
  notes: string;
  numbers: { label: string; phoneNumber: string }[];
};

export async function importBusinessContactRow(
  row: BusinessImportRowInput,
  strategy: BusinessImportStrategy
): Promise<'created' | 'updated' | 'skipped'> {
  const existing = await findDuplicateBusinessContactByPhone(row.primaryNumber);

  if (existing && strategy === 'skip') return 'skipped';

  await saveBusinessContact({
    id: existing && strategy === 'update' ? existing.id : undefined,
    name: row.name,
    categoryName: row.categoryName,
    primaryNumber: row.primaryNumber,
    notes: row.notes,
    numbers: row.numbers,
  });

  return existing && strategy === 'update' ? 'updated' : 'created';
}

export async function deleteBusinessCategory(id: number): Promise<void> {
  db.transaction((tx) => {
    const activeRow = tx
      .select({ count: sql<number>`count(*)` })
      .from(businessContacts)
      .where(and(eq(businessContacts.categoryId, id), eq(businessContacts.isDeleted, false)))
      .get();
    if ((activeRow?.count ?? 0) > 0) {
      throw new Error('in_use');
    }

    // Purge soft-deleted contacts referencing this category so FK checks pass cleanly.
    tx.delete(businessContacts)
      .where(and(eq(businessContacts.categoryId, id), eq(businessContacts.isDeleted, true)))
      .run();

    tx.delete(businessCategories).where(eq(businessCategories.id, id)).run();
  });
}
