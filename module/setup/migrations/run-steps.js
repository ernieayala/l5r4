/**
 * @module setup/migrations/run-steps
 * @description Running migration steps on one document or token (#181): the steps above the schema it is at, in
 * order, then its mark. A step that throws is logged and counted, and the document is left unmarked, so the next
 * world load tries it again.
 */
import { SYS_ID, MIGRATION_FLAG, MIGRATION_SCHEMA } from "../../config/constants.js";

/**
 * Run the steps above `schema` on one document, then mark it current. A step that throws is logged and leaves the
 * document unmarked, so the next run tries it again.
 * @param {Document} doc
 * @param {ReadonlyArray<import("./steps.js").MigrationStep>} steps
 * @param {{run: import("../migrations.js").MigrationRun, schema: number}} context - The run to count it in, and the
 *   schema the document is at
 * @returns {Promise<boolean>} Whether the document is current
 */
export async function migrateDocument(doc, steps, { run, schema }) {
  if (schema >= MIGRATION_SCHEMA) {
    return true;
  }
  const done = await migrateSteps(doc, steps, { run, schema, mark: true });
  if (done) {
    run.migrated++;
  }
  return done;
}

/**
 * Run the steps above `schema` on a document or a token, and mark it current when `mark` is set. A token carries no
 * mark: its scene does (module/setup/migrations.js migrateScene).
 * @param {Document} target
 * @param {ReadonlyArray<{schema: number, migrate: function(Document, object): Promise<void>}>} steps
 * @param {{run: import("../migrations.js").MigrationRun, schema: number, mark?: boolean}} context - The run to count
 *   a failure in, the schema it is at, and whether to mark it
 * @returns {Promise<boolean>} Whether every step, and the mark, succeeded
 */
export async function migrateSteps(target, steps, { run, schema, mark = false }) {
  try {
    for (const step of steps.filter(s => s.schema > schema)) {
      await step.migrate(target, run);
    }
    if (mark) {
      await target.setFlag(SYS_ID, MIGRATION_FLAG, MIGRATION_SCHEMA);
    }
    return true;
  } catch (err) {
    run.failed++;
    console.warn(`${SYS_ID} | Migration failed, to be tried again on the next world load`, {
      uuid: target.uuid,
      err
    });
    return false;
  }
}
