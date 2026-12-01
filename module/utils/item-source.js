/**
 * @module utils/item-source
 * @description Migrations of a whole Item source, which L5R4Item.migrateData runs before the subtype's schema cleans
 * `system`: only the whole source holds both `system` and `flags`; a legacy bow's system as a weapon's, which the
 * world migration and item creation both write; and an item's source without the flags of the actor it came from.
 * Pure functions on plain objects.
 */

import { ACTOR_ITEM_FLAGS, SYS_ID } from "../config/constants.js";

/**
 * An item's source without the system flags that describe it on the actor it came from (ACTOR_ITEM_FLAGS), so a copy
 * added to another actor grants, waits, and counts as a School there afresh (#233). Every other flag is kept.
 * @param {object} source - An Item source, as `item.toObject()` gives it
 * @returns {object} A shallow copy whose system flags leave out those keys; the source itself is not changed
 */
export function buildCopySource(source) {
  const flags = source.flags?.[SYS_ID];
  if (!flags) {
    return source;
  }
  const kept = Object.fromEntries(
    Object.entries(flags).filter(([key]) => !ACTOR_ITEM_FLAGS.includes(key))
  );
  return { ...source, flags: { ...source.flags, [SYS_ID]: kept } };
}

/**
 * A 3.2.1 kata's or kiho's `cost`, the XP 3.2.1 charged, which 4.0 replaces with the Mastery Level (#43): it moves
 * into the `legacyCost` flag, so the world migration can tell the GM where the XP changed, and a kiho at 0, which a
 * monk left for a free School kiho, becomes a School kiho (Ernie's ruling, #182). 3.2.1 Schools carry no kiho data,
 * so every such kiho converts. A kiho with `schoolKiho` already stored keeps it, as does a flag already set.
 * @param {object} source - A full Item source, with `type`, `system`, and `flags` (mutated)
 */
export function migrateLegacyCostSource(source) {
  const system = source.system;
  if (!["kata", "kiho"].includes(source.type) || !system || !("cost" in system)) {
    return;
  }
  const cost = Number(system.cost) || 0;
  delete system.cost;
  source.flags ??= {};
  source.flags[SYS_ID] = { legacyCost: cost, ...source.flags[SYS_ID] };
  if (source.type === "kiho" && system.schoolKiho === undefined) {
    system.schoolKiho = cost === 0;
  }
}

/**
 * A legacy `bow` item's system as a weapon's: marked `isBow`, `damageKeep` 0 (a bow's damage keeps no dice of its
 * own), and the bow fields kept or given the 3.2.1 bow defaults (roadmap/STAGE-02-DATA-MODELS.md decision 5).
 * @param {object} system - The bow's system data
 * @returns {object} The weapon's system data, a new object
 */
export function toBowWeaponSystem(system) {
  return {
    ...system,
    isBow: true,
    damageKeep: 0,
    str: system.str || 1,
    range: system.range || 100,
    arrow: system.arrow || "willow",
    explodesOn: system.explodesOn || 10,
    associatedSkill: system.associatedSkill || "",
    fallbackTrait: system.fallbackTrait || "ref"
  };
}
