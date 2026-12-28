import { Platform } from 'react-native';
import { openDatabaseAsync, openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { drizzle } from 'drizzle-orm/expo-sqlite';

import * as schema from './schema';

type AppDb = ReturnType<typeof createDrizzleClient>;

let sqliteDbValue: SQLiteDatabase | null = null;
let dbValue: AppDb | null = null;
let initPromise: Promise<AppDb> | null = null;

const RUNTIME_INDEX_STATEMENTS = [
  'CREATE INDEX IF NOT EXISTS idx_customers_area_deleted ON customers(area_id, is_deleted)',
  'CREATE INDEX IF NOT EXISTS idx_customers_primary_mobile ON customers(primary_mobile)',
  'CREATE INDEX IF NOT EXISTS idx_business_contacts_category_deleted ON business_contacts(category_id, is_deleted)',
  'CREATE INDEX IF NOT EXISTS idx_today_visits_date_customer ON today_visits(visit_date, customer_id)',
  'CREATE INDEX IF NOT EXISTS idx_lic_customers_area_deleted ON lic_customers(area_id, is_deleted)',
  'CREATE INDEX IF NOT EXISTS idx_lic_ledger_entries_customer ON lic_ledger_entries(lic_customer_id)',
  'CREATE INDEX IF NOT EXISTS idx_products_customer_stock_deleted_followup ON products(customer_id, stock_item_id, is_deleted, next_follow_up_date)',
  'CREATE INDEX IF NOT EXISTS idx_product_payments_product ON product_payments(product_id)',
  'CREATE INDEX IF NOT EXISTS idx_product_follow_ups_product ON product_follow_ups(product_id)',
  'CREATE INDEX IF NOT EXISTS idx_stock_items_deleted_status ON stock_items(is_deleted, status)',
] as const;

function createDrizzleClient(client: SQLiteDatabase) {
  return drizzle(client, { schema });
}

function openSync(): AppDb {
  if (!dbValue) {
    sqliteDbValue = openDatabaseSync('customers.db');
    sqliteDbValue.execSync('PRAGMA foreign_keys = ON;');
    dbValue = createDrizzleClient(sqliteDbValue);
  }
  return dbValue;
}

/**
 * Creates idempotent secondary indexes for hot foreign-key and filter columns.
 * Call after Drizzle migrations have completed.
 */
export function ensureRuntimeIndexes(client?: SQLiteDatabase): void {
  const target = client ?? sqliteDbValue;
  if (!target) {
    throw new Error('SQLite database has not been initialized yet.');
  }
  for (const statement of RUNTIME_INDEX_STATEMENTS) {
    target.execSync(statement);
  }
}

export async function initializeDatabase(): Promise<AppDb> {
  if (dbValue) return dbValue;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (Platform.OS === 'web') {
      await openDatabaseAsync('customers.db');
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    return openSync();
  })();

  return initPromise;
}

function getDb(): AppDb {
  if (!dbValue) {
    throw new Error('Database has not been initialized yet.');
  }
  return dbValue;
}

export const db = new Proxy({} as AppDb, {
  get(_target, prop, receiver) {
    const target = getDb() as AppDb & Record<PropertyKey, unknown>;
    const value = Reflect.get(target, prop, receiver);
    return typeof value === 'function' ? value.bind(target) : value;
  },
});

export const sqliteDb = new Proxy({} as SQLiteDatabase, {
  get(_target, prop, receiver) {
    if (!sqliteDbValue) {
      throw new Error('SQLite database has not been initialized yet.');
    }
    const target = sqliteDbValue as SQLiteDatabase & Record<PropertyKey, unknown>;
    const value = Reflect.get(target, prop, receiver);
    return typeof value === 'function' ? value.bind(target) : value;
  },
});
