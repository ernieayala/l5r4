/**
 * @module setup/migrations/items/bow-to-weapon
 * @description Converts the legacy "bow" item type to the unified "weapon" type with the isBow flag.
 */
import { toBowWeaponSystem } from "../../../utils/item-source.js";

/**
 * Migrates legacy "bow" item type to unified "weapon" type with isBow flag.
 *
 * Transforms deprecated standalone bow items into weapon items marked with isBow: true,
 * preserving bow-specific properties (str requirement, range, arrow type) while unifying
 * the item type structure (utils/item-source.js toBowWeaponSystem, which item creation shares).
 *
 * Uses diff: false because changing document type requires full replacement, not incremental
 * patching. Foundry VTT doesn't support partial updates when document type changes.
 *
 * @param {Item} item - An item; anything but a bow is left alone
 * @returns {Promise<void>}
 */
export async function migrateBowToWeapon(item) {
  if (item.type !== "bow") {
    return;
  }
  await item.update(
    { type: "weapon", system: toBowWeaponSystem(foundry.utils.deepClone(item.system || {})) },
    { diff: false, recursive: false, render: false }
  );
}
