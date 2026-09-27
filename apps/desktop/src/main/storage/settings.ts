import type { DatabaseSync } from 'node:sqlite';

/** Small durable settings; product data gets feature-specific repositories. */
export class SettingsStore {
  constructor(private readonly database: DatabaseSync) {}

  get(scope: string, key: string): unknown | null {
    const row = this.database.prepare(
      'SELECT value_json FROM settings WHERE scope = ? AND key = ?',
    ).get(scope, key) as { value_json: string } | undefined;
    return row ? JSON.parse(row.value_json) as unknown : null;
  }

  put(scope: string, key: string, value: unknown): void {
    const serialized = JSON.stringify(value);
    if (serialized === undefined) throw new Error('Settings values must be JSON serializable');
    this.database.prepare(`
      INSERT INTO settings (scope, key, value_json) VALUES (?, ?, ?)
      ON CONFLICT (scope, key) DO UPDATE SET
        value_json = excluded.value_json,
        updated_at = unixepoch()
    `).run(scope, key, serialized);
  }

  delete(scope: string, key: string): void {
    this.database.prepare('DELETE FROM settings WHERE scope = ? AND key = ?').run(scope, key);
  }
}
