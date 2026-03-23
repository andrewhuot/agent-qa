"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.captureScreenshot = captureScreenshot;
exports.getScreenshotsForResult = getScreenshotsForResult;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const uuid_1 = require("uuid");
const config_1 = require("../config");
const db_1 = require("../db");
/**
 * Capture a screenshot and store it with metadata.
 */
async function captureScreenshot(page, resultId, label) {
    // Ensure screenshot directory exists
    if (!fs_1.default.existsSync(config_1.config.screenshotDir)) {
        fs_1.default.mkdirSync(config_1.config.screenshotDir, { recursive: true });
    }
    const filename = `${resultId}-${Date.now()}.png`;
    const filepath = path_1.default.join(config_1.config.screenshotDir, filename);
    await page.screenshot({ path: filepath, fullPage: false });
    // Store metadata in DB
    const db = (0, db_1.getDb)();
    db.prepare(`
    INSERT INTO screenshots (id, result_id, path, label, captured_at)
    VALUES (?, ?, ?, ?, ?)
  `).run((0, uuid_1.v4)(), resultId, filename, label, new Date().toISOString());
    return filename;
}
/**
 * Get all screenshots for a test result.
 */
function getScreenshotsForResult(resultId) {
    const db = (0, db_1.getDb)();
    return db.prepare('SELECT * FROM screenshots WHERE result_id = ?').all(resultId);
}
//# sourceMappingURL=screenshots.js.map