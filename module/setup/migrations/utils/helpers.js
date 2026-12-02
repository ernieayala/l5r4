/**
 * @module setup/migrations/utils/helpers
 * @description Shared helpers for the data migration steps: Wound Rank data normalization, and the migration schema
 * a document is at.
 */
import {
  SYS_ID,
  LEGACY_MIGRATION_FLAG,
  MIGRATION_FLAG,
  MIGRATION_SCHEMA
} from "../../../config/constants.js";

/** The first system version whose migration brought documents to schema 1. */
const SCHEMA_1_VERSION = "4.0.0";

/**
 * Normalizes wound level data types and ensures penalties are positive values.
 *
 * Converts legacy string types to numbers and ensures wound penalties are stored as
 * positive absolute values (L5R4 represents penalties as positive TN increases, not
 * negative modifiers). Mutates the wound data object in place.
 *
 * L5R4 Wound Penalties:
 * - Nicked: +3 TN, Grazed: +5 TN, Hurt: +10 TN, Injured: +15 TN
 * - Crippled: +20 TN, Down: +40 TN
 * - Penalties increase the TN of all rolls, making actions harder.
 *
 * @param {object} woundData - Wound level data object with penalty/value properties (mutated)
 * @returns {boolean} True if any normalization changes were made, false otherwise
 */
export function migrateWoundLevelData(woundData) {
  let changed = false;

  for (const [_key, level] of Object.entries(woundData)) {
    if (typeof level.penalty === "string") {
      level.penalty = Math.abs(parseInt(level.penalty) || 0);
      changed = true;
    } else if (typeof level.penalty === "number" && level.penalty < 0) {
      level.penalty = Math.abs(level.penalty);
      changed = true;
    }

    if (typeof level.value === "string") {
      level.value = parseInt(level.value) || 0;
      changed = true;
    }
  }

  return changed;
}

/**
 * The migration schema a document's source is at (#181). Its MIGRATION_FLAG when set. Otherwise the version it was
 * migrated or saved with decides: 4.0.0 or later is schema 1, the steps 4.0.0 ran; earlier, or another system's,
 * is 0. A source with no version, or one saved by the running version, was made now and is current.
 * @param {object} source - A document's source, or its creation data
 * @param {string|null} [legacyVersion] - The version to read when the source has no LEGACY_MIGRATION_FLAG: for a
 *   world document, the version the world last migrated to (the `lastMigratedVersion` setting), since the server
 *   stamps the running version on every edit and the saved version may say only that it was edited since (#234).
 *   Data imported from an older export is read at the older of the two, since "Import Data" clears the document's
 *   flags and an edit never stamps an export (#261)
 * @returns {number}
 */
export function getMigrationSchema(source, legacyVersion = null) {
  const flags = source.flags?.[SYS_ID] ?? {};
  if (Number.isInteger(flags[MIGRATION_FLAG])) {
    return flags[MIGRATION_FLAG];
  }
  const version =
    flags[LEGACY_MIGRATION_FLAG] ??
    getOlderVersion(legacyVersion, getExportVersion(source._stats)) ??
    getSavedVersion(source._stats);
  if (!version || !foundry.utils.isNewerVersion(game.system.version, version)) {
    return MIGRATION_SCHEMA;
  }
  return foundry.utils.isNewerVersion(SCHEMA_1_VERSION, version) ? 0 : 1;
}

/**
 * The migration a world load runs on this client: none unless it is the active GM's, an ordinary run while Run
 * migrations is on, and a forced one whenever Force migration is on, even with Run migrations off, since Force is a
 * request for one run (Ernie's ruling, #235).
 * @param {object} state
 * @param {boolean} state.answering - Whether this client is the active GM's
 * @param {boolean} state.runMigration - The Run migrations on startup setting
 * @param {boolean} state.forceMigration - The Force migration setting
 * @returns {{force: boolean}|null} The run's options, or null for none
 */
export function getLoadMigration({ answering, runMigration, forceMigration }) {
  if (!answering || !(runMigration || forceMigration)) {
    return null;
  }
  return { force: forceMigration };
}

/**
 * The system version a document was saved with: its export's when it was exported, "0.0.0" when another system
 * saved it, null when none is recorded.
 * @param {object|undefined} stats - The source's `_stats`
 * @returns {string|null}
 */
function getSavedVersion(stats) {
  const saved = stats?.exportSource ?? stats;
  if (!saved?.systemVersion) {
    return null;
  }
  return !saved.systemId || saved.systemId === SYS_ID ? saved.systemVersion : "0.0.0";
}

/**
 * The system version of the export a document's data came from, null when it came from none. An export by another
 * system reads as "0.0.0", as getSavedVersion reads it.
 * @param {object|undefined} stats - The source's `_stats`, stored data
 * @returns {string|null}
 */
function getExportVersion(stats) {
  return stats?.exportSource?.systemVersion ? getSavedVersion(stats) : null;
}

/**
 * The older of two versions, either of which may be absent.
 * @param {string|null} a
 * @param {string|null} b
 * @returns {string|null}
 */
function getOlderVersion(a, b) {
  if (!a || !b) {
    return a || b || null;
  }
  return foundry.utils.isNewerVersion(a, b) ? b : a;
}
