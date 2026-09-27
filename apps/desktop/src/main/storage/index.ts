import { DatabaseSync } from 'node:sqlite';
import { chmodSync, mkdirSync } from 'node:fs';
import path from 'node:path';

const schemaVersion = 3;

function migrate(database: DatabaseSync): void {
  database.exec('BEGIN IMMEDIATE');
  try {
    const row = database.prepare('PRAGMA user_version').get() as { user_version: number };
    if (row.user_version > schemaVersion)
      throw new Error('This local database was created by a newer OpenRunable version');
    if (row.user_version < 1) {
      database.exec(`
        CREATE TABLE settings (
          scope TEXT NOT NULL,
          key TEXT NOT NULL,
          value_json TEXT NOT NULL CHECK (json_valid(value_json)),
          updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
          PRIMARY KEY (scope, key)
        );
      `);
    }
    if (row.user_version < 2) {
      database.exec(`
        CREATE TABLE provider_profiles (
          id TEXT PRIMARY KEY,
          preset TEXT NOT NULL,
          capability TEXT NOT NULL CHECK (capability IN ('language', 'transcription')),
          name TEXT NOT NULL,
          base_url TEXT NOT NULL,
          auth_mode TEXT NOT NULL DEFAULT 'bearer' CHECK (auth_mode IN ('bearer', 'x-api-key', 'none')),
          selected_model TEXT,
          models_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(models_json)),
          is_default INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
          last_checked_at INTEGER,
          created_at INTEGER NOT NULL DEFAULT (unixepoch()),
          updated_at INTEGER NOT NULL DEFAULT (unixepoch())
        );
        CREATE UNIQUE INDEX provider_default_by_capability
          ON provider_profiles (capability) WHERE is_default = 1;
        CREATE TABLE provider_credentials (
          profile_id TEXT PRIMARY KEY REFERENCES provider_profiles(id) ON DELETE CASCADE,
          ciphertext BLOB NOT NULL
        );
      `);
    }
    if (row.user_version < 3) {
      database.exec('ALTER TABLE provider_profiles ADD COLUMN verified_at INTEGER');
      // Profiles saved before validation was required have unknown credentials.
      database.exec('UPDATE provider_profiles SET is_default = 0');
    }
    database.exec(`PRAGMA user_version = ${schemaVersion}`);
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

/** Main-process only. Future features add their own tables through versioned migrations. */
export function openLocalDatabase(userDataDirectory: string): DatabaseSync {
  const dataDirectory = path.join(userDataDirectory, 'data');
  mkdirSync(dataDirectory, { recursive: true, mode: 0o700 });
  if (process.platform !== 'win32') chmodSync(dataDirectory, 0o700);
  const filename = path.join(dataDirectory, 'openrunable.sqlite');
  const database = new DatabaseSync(filename, { timeout: 5_000, defensive: true });
  try {
    if (process.platform !== 'win32') chmodSync(filename, 0o600);
    database.exec('PRAGMA foreign_keys = ON');
    database.exec('PRAGMA trusted_schema = OFF');
    const journal = database.prepare('PRAGMA journal_mode = WAL').get() as { journal_mode: string };
    if (journal.journal_mode.toLowerCase() !== 'wal') throw new Error('SQLite WAL mode is unavailable');
    database.exec('PRAGMA synchronous = FULL');
    migrate(database);
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}
