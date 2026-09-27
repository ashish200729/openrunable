import { afterEach, expect, it } from 'vitest';
import { mkdtempSync, rmSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openLocalDatabase } from './index';
import { SettingsStore } from './settings';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';

const directories: string[] = [];

function testDirectory(): string {
  const directory = mkdtempSync(path.join(os.tmpdir(), 'openrunable-sqlite-'));
  directories.push(directory);
  return directory;
}

afterEach(() => {
  for (const directory of directories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('opens a private local database and preserves settings across restarts', () => {
  const directory = testDirectory();
  const database = openLocalDatabase(directory);
  expect(database.prepare('PRAGMA user_version').get()).toMatchObject({ user_version: 3 });
  expect(database.prepare('PRAGMA journal_mode').get()).toMatchObject({ journal_mode: 'wal' });
  expect(database.prepare('PRAGMA foreign_keys').get()).toMatchObject({ foreign_keys: 1 });
  const settings = new SettingsStore(database);
  settings.put('flow', 'setup', { dismissed: true });
  expect(settings.get('flow', 'setup')).toEqual({ dismissed: true });
  database.close();

  if (process.platform !== 'win32') {
    const mode = statSync(path.join(directory, 'data', 'openrunable.sqlite')).mode & 0o777;
    expect(mode).toBe(0o600);
  }

  const reopened = openLocalDatabase(directory);
  const persisted = new SettingsStore(reopened);
  expect(persisted.get('flow', 'setup')).toEqual({ dismissed: true });
  persisted.put('flow', 'setup', { dismissed: false });
  expect(persisted.get('flow', 'setup')).toEqual({ dismissed: false });
  persisted.delete('flow', 'setup');
  expect(persisted.get('flow', 'setup')).toBeNull();
  reopened.close();
});

it('refuses a database from a newer app version without changing it', () => {
  const directory = testDirectory();
  const database = openLocalDatabase(directory);
  new SettingsStore(database).put('keep', 'value', { saved: true });
  database.exec('PRAGMA user_version = 99');
  database.close();

  expect(() => openLocalDatabase(directory)).toThrow('newer OpenRunable version');
  const file = path.join(directory, 'data', 'openrunable.sqlite');
  expect(statSync(file).size).toBeGreaterThan(0);
});

it('upgrades the previous local settings schema without losing values', () => {
  const directory = testDirectory();
  const dataDirectory = path.join(directory, 'data');
  mkdirSync(dataDirectory);
  const previous = new DatabaseSync(path.join(dataDirectory, 'openrunable.sqlite'));
  previous.exec(`CREATE TABLE settings (
    scope TEXT NOT NULL, key TEXT NOT NULL,
    value_json TEXT NOT NULL CHECK (json_valid(value_json)),
    updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
    PRIMARY KEY (scope, key)
  ); PRAGMA user_version = 1;`);
  previous.prepare('INSERT INTO settings (scope, key, value_json) VALUES (?, ?, ?)')
    .run('existing', 'choice', '{"saved":true}');
  previous.close();

  const upgraded = openLocalDatabase(directory);
  expect(upgraded.prepare('PRAGMA user_version').get()).toMatchObject({ user_version: 3 });
  expect(new SettingsStore(upgraded).get('existing', 'choice')).toEqual({ saved: true });
  expect(upgraded.prepare("SELECT name FROM sqlite_master WHERE name = 'provider_profiles'").get()).toMatchObject({ name: 'provider_profiles' });
  upgraded.close();
});

it('marks older provider profiles unverified instead of treating saved keys as working', () => {
  const directory = testDirectory();
  const dataDirectory = path.join(directory, 'data');
  mkdirSync(dataDirectory);
  const previous = new DatabaseSync(path.join(dataDirectory, 'openrunable.sqlite'));
  previous.exec(`
    CREATE TABLE provider_profiles (
      id TEXT PRIMARY KEY, preset TEXT NOT NULL, capability TEXT NOT NULL,
      name TEXT NOT NULL, base_url TEXT NOT NULL, auth_mode TEXT NOT NULL,
      selected_model TEXT, models_json TEXT NOT NULL, is_default INTEGER NOT NULL,
      last_checked_at INTEGER, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
    );
    INSERT INTO provider_profiles VALUES
      ('old-profile', 'deepseek', 'language', 'Old key', 'https://api.deepseek.com/v1',
       'bearer', 'old-model', '[]', 1, NULL, 1, 1);
    PRAGMA user_version = 2;
  `);
  previous.close();

  const upgraded = openLocalDatabase(directory);
  expect(upgraded.prepare('PRAGMA user_version').get()).toMatchObject({ user_version: 3 });
  expect(upgraded.prepare('SELECT is_default, verified_at FROM provider_profiles WHERE id = ?').get('old-profile'))
    .toMatchObject({ is_default: 0, verified_at: null });
  upgraded.close();
});
