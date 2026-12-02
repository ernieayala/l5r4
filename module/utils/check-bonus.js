/**
 * @module utils/check-bonus
 * @description The bonus a sheet's roll label adds for a check, read as the roll reads it (#236, #256): the Active
 * Effect values for its Skill, Trait, and Ring, the RollModifier rules by the roll's selectors, `check:<kind>` option,
 * weapon options, and an attack's default range, and a Lost character's Taint Rank. Pure.
 */

import { toInt } from "./type-coercion.js";
import { getSelectorBonus } from "./rule-bag.js";
import { buildCheckSelectors, buildWeaponOptions, toSkillKey } from "./selectors.js";
import { getHighestRing, getLostBonus } from "./taint.js";

/**
 * The roll, keep, and total bonus a sheet label shows for a check: Active Effect values in `system.bonuses` for its
 * Skill, Trait, and Ring, plus the RollModifier rules the roll reads, by the same selectors (buildCheckSelectors),
 * the roll's `check:<kind>` option, and a weapon's options (buildWeaponOptions), so Fear, Dazed, Taint, Technique, and
 * weapon bonuses reach the label as they reach the roll (#236, #256). An attack's rules limited to a range count for
 * its default range, ranged for a bow and melee otherwise, as the roll's own default (Ernie's ruling, #256). A Lost
 * character adds the Taint Rank to a physical Trait roll. The roll dialog lists the same sources one by one, with the
 * situational ones (a target, a stance's other range) as well.
 * game-rules/89_shadowlands_taint.md, p.279
 * @param {object} actor - Prepared actor document
 * @param {object} check - What the label is for, as the roll names it
 * @param {string} check.kind - skill, trait, ring, spell, or attack
 * @param {string} [check.skill] - Skill name
 * @param {string} [check.trait] - Trait key
 * @param {string} [check.ring] - Ring key
 * @param {{type: string, social: boolean, school: boolean}} [check.skillData] - The Skill item's data
 * @param {object|null} [check.weapon] - The weapon an attack is made with
 * @returns {{roll: number, keep: number, total: number}}
 */
export function getCheckBonus(actor, { kind, skill, trait, ring, skillData, weapon = null }) {
  const effects = getEffectBonus(actor, { skill, trait, ring });
  const rules = getSelectorBonus(
    actor.ruleBag,
    buildCheckSelectors({ kind, skill, trait, ring, skillData }),
    {
      options: new Set([...actor.rollOptions, `check:${kind}`, ...buildWeaponOptions(weapon)]),
      weaponId: weapon?.id ?? null,
      range: kind === "attack" ? (weapon?.system.isBow ? "ranged" : "melee") : null
    }
  );
  const lost = getLostBonus({
    rank: toInt(actor.system.shadowTaint.rank),
    highestRing: getHighestRing(actor.system.rings),
    kind,
    trait
  });
  return {
    roll: effects.roll + rules.roll,
    keep: effects.keep + rules.keep,
    total: effects.total + rules.total + lost
  };
}

/**
 * The Active Effect values in `system.bonuses` for a check's Skill, Trait, and Ring, summed.
 * @param {object} actor - Prepared actor document
 * @param {{skill?: string, trait?: string, ring?: string}} check
 * @returns {{roll: number, keep: number, total: number}}
 */
function getEffectBonus(actor, { skill, trait, ring }) {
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
  return sum;
}
