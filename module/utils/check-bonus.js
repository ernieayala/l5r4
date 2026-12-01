/**
 * @module utils/check-bonus
 * @description The bonus a sheet's roll label adds for a check, read as the roll reads it (#236): the Active Effect
 * values for its Skill, Trait, and Ring, and the RollModifier rules by the roll's selectors and `check:<kind>` option.
 * Pure.
 */

import { toInt } from "./type-coercion.js";
import { getSelectorBonus } from "./rule-bag.js";
import { buildCheckSelectors, toSkillKey } from "./selectors.js";

/**
 * The roll, keep, and total bonus a sheet label shows for a check: Active Effect values in `system.bonuses` for its
 * Skill, Trait, and Ring, plus the RollModifier rules the roll reads, by the same selectors (buildCheckSelectors) and
 * the roll's `check:<kind>` option, so Fear, Dazed, Taint, and Technique bonuses reach the label as they reach the roll
 * (#236). The roll dialog lists the same sources one by one, with the situational ones (a target, a stance) as well.
 * @param {object} actor - Prepared actor document
 * @param {object} check - What the label is for, as the roll names it
 * @param {string} check.kind - skill, trait, ring, spell, or attack
 * @param {string} [check.skill] - Skill name
 * @param {string} [check.trait] - Trait key
 * @param {string} [check.ring] - Ring key
 * @param {{type: string, social: boolean, school: boolean}} [check.skillData] - The Skill item's data
 * @param {string|null} [check.weaponId] - The weapon an attack is made with
 * @returns {{roll: number, keep: number, total: number}}
 */
export function getCheckBonus(actor, { kind, skill, trait, ring, skillData, weaponId = null }) {
  const sum = { roll: 0, keep: 0, total: 0 };
  for (const [category, name] of [
    ["skill", skill && toSkillKey(skill)],
    ["trait", trait],
    ["ring", ring]
  ]) {
    const effect = (name && actor.system.bonuses[category][name]) || {};
    sum.roll += toInt(effect.roll);
    sum.keep += toInt(effect.keep);
    sum.total += toInt(effect.total);
  }
  const rules = getSelectorBonus(
    actor.ruleBag,
    buildCheckSelectors({ kind, skill, trait, ring, skillData }),
    { options: new Set([...actor.rollOptions, `check:${kind}`]), weaponId }
  );
  return {
    roll: sum.roll + rules.roll,
    keep: sum.keep + rules.keep,
    total: sum.total + rules.total
  };
}
