import fs from 'fs';
import path from 'path';
import { v4 as uuid } from 'uuid';
import { config } from '../config';
import { getDb } from '../db';
import type { PlaywrightPage } from '../types';

/**
 * Capture a screenshot and store it with metadata.
 */
export async function captureScreenshot(
  page: PlaywrightPage,
  resultId: string,
  label: string,
): Promise<string> {
  // Ensure screenshot directory exists
  if (!fs.existsSync(config.screenshotDir)) {
    fs.mkdirSync(config.screenshotDir, { recursive: true });
  }

  const filename = `${resultId}-${Date.now()}.png`;
  const filepath = path.join(config.screenshotDir, filename);

  await page.screenshot({ path: filepath, fullPage: false });

  // Store metadata in DB
  const db = getDb();
  db.prepare(`
    INSERT INTO screenshots (id, result_id, path, label, captured_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(uuid(), resultId, filename, label, new Date().toISOString());

  return filename;
}

/**
 * Get all screenshots for a test result.
 */
export function getScreenshotsForResult(resultId: string) {
  const db = getDb();
  return db.prepare('SELECT * FROM screenshots WHERE result_id = ?').all(resultId);
}
