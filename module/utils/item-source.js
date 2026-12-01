/**
 * @module utils/item-source
 * @description Migrations of a whole Item source, which L5R4Item.migrateData runs before the subtype's schema cleans
 * `system`: only the whole source holds both `system` and `flags`; and a legacy bow's system as a weapon's, which
 * the world migration and item creation both write. Pure functions on plain objects.
 */

import { SYS_ID } from "../config/constants.js";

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
