import { sql, type SQL } from 'drizzle-orm';
import type { AnySQLiteColumn } from 'drizzle-orm/sqlite-core';

export const LIKE_ESCAPE_CHAR = '\\';

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `${LIKE_ESCAPE_CHAR}${match}`);
}

export function buildSearchPattern(rawQuery: string): string {
  const trimmed = rawQuery.trim();
  if (!trimmed) return '';
  return `%${escapeLikePattern(trimmed)}%`;
}

export function likeContains(column: AnySQLiteColumn, value: string): SQL {
  const pattern = buildSearchPattern(value);
  return sql`${column} LIKE ${pattern} ESCAPE ${LIKE_ESCAPE_CHAR}`;
}
