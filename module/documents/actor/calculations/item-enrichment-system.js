/**
 * @module documents/actor/calculations/item-enrichment-system
 * @description Adds roll formulas to an actor's owned items during actor data preparation, from the actor's Traits,
 * Rings, School Rank, and rules: a Skill's roll, a spell's casting roll and TN, a weapon's attack and damage. The
 * values are written onto the prepared items as display strings ("7k4") and recomputed on every preparation.
 */

import { SYS_ID } from "../../../config/constants.js";
import { toInt } from "../../../utils/type-coercion.js";
import { formatPool } from "../../../utils/check.js";
import { logError } from "../../../utils/error-logging.js";
import { T } from "../../../utils/localization.js";
import { getCheckBonus } from "../../../utils/check-bonus.js";
import { getEffectiveTrait, getWeaponSkillTrait, ringRankOf } from "../../../utils/mechanics.js";
import {
  getCastingSchoolRank,
  getAffinityDeficiencyModifier
} from "../../../utils/spell-casting.js";
import { prepareWeaponDamage } from "../../item/preparation/derived-data.js";

/**
 * Add roll formulas to every Skill, spell, and weapon the actor owns. A failure leaves the items without formulas
 * and is logged, so the sheet still renders.
 * @param {Actor} actor - The actor whose items to enrich
 */
export function prepareItemFormulas(actor) {
  if (!actor?.items) {
    return;
  }

  try {
    for (const item of actor.items) {
      if (!item?.type) {
        continue;
      }
      prepareOwnedItemFormula(actor, item);
    }
  } catch (err) {
    logError("Failed to enrich actor items", err, {
      actorId: actor?.id,
      actorName: actor?.name
    });
    // Items remain unenriched - formulas won't display but won't break functionality
  }
}

/**
 * Add one owned item's roll formula by its type: a Skill's, a spell's, or a weapon's or bow's; other types have none.
 * @param {Actor} actor - The actor who owns the item
 * @param {Item} item - The item to enrich
 */
function prepareOwnedItemFormula(actor, item) {
  switch (item.type) {
    case "skill":
      prepareSkillFormula(actor, item);
      break;
    case "spell":
      prepareSpellFormula(actor, item);
      break;
    case "weapon":
    case "bow":
      prepareWeaponFormula(actor, item);
      break;
    default:
      break;
  }
}

/**
 * Set a Skill's `roll`, `keep`, and `rollFormula`: Trait + rank + roll bonuses, keep Trait + keep bonuses,
 * each at least 0. The bonuses are those the Skill Roll adds (getCheckBonus): Fear and Dazed on every roll, the Skill's
 * type and tags, the Skill and its Trait (#236).
 * @param {Actor} actor - The actor who owns the skill
 * @param {Item} skill - The skill item to enrich
 */
function prepareSkillFormula(actor, skill) {
  const traitKey = String(skill.system?.trait ?? "").toLowerCase();
  const traitEff = getEffectiveTrait(actor, traitKey);
  const rank = toInt(skill.system?.rank);

  const {
    roll: rollBonus,
    keep: keepBonus,
    total: totalBonus
  } = getCheckBonus(actor, {
    kind: "skill",
    skill: skill.name,
    trait: traitKey,
    skillData: skill.system
  });

  // Calculate final roll/keep values (minimum 0)
  skill.system.roll = Math.max(0, traitEff + rank + rollBonus);
  skill.system.keep = Math.max(0, traitEff + keepBonus);
  skill.system.rollFormula = formatLabel({
    roll: skill.system.roll,
    keep: skill.system.keep,
    bonus: totalBonus
  });
}

/**
 * Set a spell's `castTn`, `castRoll`, `castKeep`, and `castFormula`: Ring + School Rank, keep Ring, the School Rank
 * moved by the caster's Affinity or Deficiency for the spell's element.
 * game-rules/29_types_of_rolls.md, p.80
 * game-rules/66_magic_and_spell_casting.md, p.163-164
 * game-rules/67_universal_spells.md, p.164-165
 * @param {Actor} actor - The actor who owns the spell
 * @param {Item} spell - The spell item to enrich
 */
function prepareSpellFormula(actor, spell) {
  const masteryLevel = Math.max(1, toInt(spell.system.mastery));
  // Casting TN: 5 + 5 x Mastery Level
  // game-rules/66_magic_and_spell_casting.md, p.163
  spell.system.castTn = 5 + masteryLevel * 5;

  // A universal spell's element is chosen when it is cast
  // game-rules/67_universal_spells.md, p.164-165
  const ringKey = String(spell.system.ring).toLowerCase();
  if (ringKey === "all") {
    spell.system.castRoll = 0;
    spell.system.castKeep = 0;
    spell.system.castFormula = T("l5r4.magic.spells.anyElement");
    return;
  }

  // The same pool the Spell Casting Roll rolls (module/services/dice/rolls/spell-cast-roll.js): Ring + School Rank,
  // keep Ring, the School Rank moved by Affinity or Deficiency, with the bonuses the cast adds (#236)
  // game-rules/29_types_of_rolls.md, p.80
  // game-rules/66_magic_and_spell_casting.md, p.163-164
  const ring = ringRankOf(actor, ringKey);
  const schoolRank = getCastingSchoolRank(actor) + getAffinityDeficiencyModifier(actor, ringKey);
  const bonus = getCheckBonus(actor, { kind: "spell", ring: ringKey });
  spell.system.castRoll = Math.max(0, ring + schoolRank + bonus.roll);
  spell.system.castKeep = Math.max(0, ring + bonus.keep);
  spell.system.castFormula = formatLabel({
    roll: spell.system.castRoll,
    keep: spell.system.castKeep,
    bonus: bonus.total
  });
}

/**
 * Set a weapon's attack pool (`attackRoll`, `attackKeep`, `attackFormula`) and `damageFormula`. The attack is the
 * weapon Skill and Trait with the bonuses the attack roll adds (getWeaponSkillTrait, getCheckBonus), such as the Full
 * Attack Stance's +2k1 on a melee weapon, rules for the weapon's default range counting (#256); optional rules wait
 * for the roll dialog. The damage is the weapon's prepared damage.
 * game-rules/36_stances.md, p.84
 * @param {Actor} actor - The actor who owns the weapon
 * @param {Item} weapon - The weapon or bow item to enrich
 */
function prepareWeaponFormula(actor, weapon) {
  const weaponSkill = getWeaponSkillTrait(actor, weapon);
  weapon.attackRoll = weaponSkill.rollBonus;
  weapon.attackKeep = weaponSkill.keepBonus;
  weapon.attackFormula = formatLabel({
    roll: weapon.attackRoll,
    keep: weapon.attackKeep,
    bonus: weaponSkill.totalBonus
  });

  // Recompute damage now that the owner's Active Effects apply: item preparation ran before them (issue #29)
  prepareWeaponDamage(weapon);
  weapon.system.derivedDamageFormula = formatLabel({
    roll: weapon.system.derivedDamageRoll,
    keep: weapon.system.derivedDamageKeep
  });
}

/**
 * A pool's label on the sheet, the pool its roll rolls: the Ten Dice Rule applied, with the world's Little Truths
 * exception when it is on (#192).
 * game-rules/26_special_dice_rules.md, p.77
 * @param {{roll: number, keep: number, bonus?: number}} pool
 * @returns {string}
 */
function formatLabel(pool) {
  return formatPool(pool, { littleTruths: game.settings.get(SYS_ID, "LtException") });
}
