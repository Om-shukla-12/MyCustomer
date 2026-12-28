import { db, ensureRuntimeIndexes } from './client';
import { relationshipTags } from './schema';
import { DEFAULT_RELATIONSHIP_TAGS, OTHER_TAG_NAME } from '@/lib/constants';

export async function seedRelationshipTags() {
  ensureRuntimeIndexes();

  const existing = await db.select({ name: relationshipTags.name }).from(relationshipTags);
  if (existing.length === 0) {
    await db
      .insert(relationshipTags)
      .values(DEFAULT_RELATIONSHIP_TAGS.map((name) => ({ name, isSystemDefault: true })))
      .onConflictDoNothing();
    return;
  }

  const existingNames = new Set(existing.map((row) => row.name));
  if (!existingNames.has(OTHER_TAG_NAME)) {
    await db
      .insert(relationshipTags)
      .values({ name: OTHER_TAG_NAME, isSystemDefault: true })
      .onConflictDoNothing();
  }
}
