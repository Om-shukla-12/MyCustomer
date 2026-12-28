import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

type JournalEntry = {
  idx: number;
  version: string;
  when: number;
  tag: string;
  breakpoints: boolean;
};

type Journal = {
  version: string;
  dialect: string;
  entries: JournalEntry[];
};

const DRIZZLE_DIR = path.resolve(__dirname, '..', 'drizzle');

describe('drizzle migrations integrity', () => {
  it('matches _journal.json entries with SQL files and migrations.js exports', () => {
    const journalPath = path.join(DRIZZLE_DIR, 'meta', '_journal.json');
    const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8')) as Journal;
    const migrationsJs = fs.readFileSync(path.join(DRIZZLE_DIR, 'migrations.js'), 'utf8');

    const sqlFiles = fs
      .readdirSync(DRIZZLE_DIR)
      .filter((name) => name.endsWith('.sql'))
      .sort();

    expect(journal.entries.length).toBeGreaterThan(0);

    const expectedSqlFiles = journal.entries.map((entry) => `${entry.tag}.sql`).sort();
    expect(sqlFiles).toEqual(expectedSqlFiles);

    journal.entries.forEach((entry, index) => {
      expect(entry.idx).toBe(index);
      const id = `m${String(index).padStart(4, '0')}`;
      expect(migrationsJs).toContain(`import ${id} from './${entry.tag}.sql';`);
      expect(migrationsJs).toMatch(new RegExp(`\\b${id}\\b`));
    });
  });
});
