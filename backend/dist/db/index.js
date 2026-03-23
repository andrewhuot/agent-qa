"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getDb = getDb;
exports.closeDb = closeDb;
exports.createTestDb = createTestDb;
const better_sqlite3_1 = __importDefault(require("better-sqlite3"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const config_1 = require("../config");
const schema_1 = require("./schema");
let db = null;
function getDb() {
    if (db)
        return db;
    // Ensure data directory exists
    const dir = path_1.default.dirname(config_1.config.dbPath);
    if (!fs_1.default.existsSync(dir)) {
        fs_1.default.mkdirSync(dir, { recursive: true });
    }
    db = new better_sqlite3_1.default(config_1.config.dbPath);
    // Enable WAL mode for better concurrent read performance
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    // Run schema creation
    db.exec(schema_1.SCHEMA_SQL);
    return db;
}
function closeDb() {
    if (db) {
        db.close();
        db = null;
    }
}
/** Create a fresh in-memory database for testing */
function createTestDb() {
    const testDb = new better_sqlite3_1.default(':memory:');
    testDb.pragma('foreign_keys = ON');
    testDb.exec(schema_1.SCHEMA_SQL);
    return testDb;
}
//# sourceMappingURL=index.js.map