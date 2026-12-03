/**
 * @module services/dice/check/card
 * @description The check card: a `roll` message's card rendered from its stored context alone, with the optional
 * Honor Roll it offers and the lines a hit's maneuvers add, and the "+2k1 +5" text of a modifier that the card and
 * the check dialog both show.
 * game-rules/38_maneuvers.md, p.86-87
 * game-rules/43_honor.md, p.92
 */

import { SYS_ID } from "../../../config/constants.js";
import { CHAT_TEMPLATES } from "../../../config/templates.js";
import { F, T } from "../../../utils/localization.js";
import { getKeepableDice } from "../../../utils/kept-dice.js";
import { toInt } from "../../../utils/type-coercion.js";
import { queueWrite } from "../../write-queue.js";

/**
 * Roll kinds the Honor Roll can re-roll: Skill, Trait, Ring, and Spell Casting rolls.
 * game-rules/43_honor.md, p.92
 */
const honorRollKinds = new Set(["skill", "attack", "trait", "ring", "spell", "maho"]);

/**
 * Whether a check's card offers the optional Honor Roll (roadmap/STAGE-11 decision 3): the world setting is on and
 * the roll failed, and it is not itself an Honor Roll. Whether the roller still has it this session is checked on the
 * click (module/services/dice/check/honor-roll.js, rollHonor).
 * game-rules/43_honor.md, p.92
 * @param {object} system - RollMessageData source
 * @returns {boolean}
 */
export function isHonorRollOffered(system) {
  return (
    game.settings.get(SYS_ID, "honorRoll") &&
    system.outcome.success === false &&
    honorRollKinds.has(system.kind) &&
    !system.honorRollOf
  );
}

/**
 * Whether the roller has an Honor Rank to call on for an Honor Roll: a character at Rank 0 has none, and an NPC has
 * no Honor at all. The card shows no button the roller could never use (#107).
 * game-rules/43_honor.md, p.92
 * @param {Actor|null|undefined} actor - The roller
 * @returns {boolean}
 */
export function hasHonorToCall(actor) {
  return toInt(actor?.system.honor?.rank) >= 1;
}

/**
 * What a check card's buttons have started, kept in its message's `flags.l5r4-enhanced.used` so the card shows it
 * (#140).
 * @typedef {object} CardUse
 * @property {string} [damage]          The damage roll a hit's button posted
 * @property {{uuid: string, name: string, wounds: number, resultId: string}[]} [applied] Actors a damage roll was
 *   applied to, with the Wounds each took and its result card
 * @property {number[]} [conditions]    Indexes of the offered conditions applied to the target
 * @property {string} [grapple]         The grapple card the hit started
 */

/**
 * Render a check's card from its stored context and what its buttons have started.
 * @param {object} system - RollMessageData source
 * @param {Roll} roll
 * @param {{actorId?: string, used?: CardUse}} [extra] - The roller's id, and the card's use so far
 * @returns {Promise<string>}
 */
export async function renderCheckCard(system, roll, { actorId = "", used = {} } = {}) {
  const success = system.outcome.success;
  const isAttack = system.kind === "attack";
  const hit = isAttack && success === true;
  const maneuvers = system.maneuvers ?? {};
  const missed = isAttack ? "l5r4.ui.mechanics.rolls.missed" : "l5r4.ui.mechanics.rolls.failure";
  return foundry.applications.handlebars.renderTemplate(CHAT_TEMPLATES.checkCard, {
    ...system,
    ...buildUseContext(system, used),
    ...buildTnContext(system),
    outcomeText: T(success ? "l5r4.ui.mechanics.rolls.success" : missed),
    appliedModifiers: system.modifiers
      .filter(m => m.enabled && (m.roll || m.keep || m.total))
      .map(m => ({ label: m.label, text: formatModifier(m) })),
    roll: await roll.render(),
    damageButton: hit && !maneuvers.grapple ? (system.damage?.label ?? "") : "",
    maneuverNotes: hit
      ? formatManeuverNotes(maneuvers, Boolean(system.target?.uuid))
      : formatUnhitManeuvers(maneuvers, success),
    contest: hit && Boolean(system.target?.uuid) && (maneuvers.knockdown || maneuvers.disarm),
    grappleButton: hit && Boolean(system.target?.uuid) && maneuvers.grapple,
    applyTarget: system.kind === "damage" ? system.target?.name : "",
    honorRoll: isHonorRollOffered(system) && hasHonorToCall(game.actors.get(actorId)),
    keptDiceButton: hasKeepChoice(roll),
    actorId
  });
}

/**
 * Record what a check card's button started and render the card again to show it, in one update. Updates to one card
 * run one at a time, each reading the card's use as the one before left it, so two results posted together never drop
 * each other's line (#228). Only the card's author or a GM may change a message; a click by anyone else changes the
 * game but leaves the card as it was.
 * @param {ChatMessage} message - A `roll` message
 * @param {function(CardUse): CardUse} getChange - What to add to the card's use, given its use so far
 * @returns {Promise<void>}
 */
export function updateCheckCardUse(message, getChange) {
  if (!message.canUserModify(game.user, "update")) {
    return Promise.resolve();
  }
  return queueWrite(`card:${message.uuid}`, async () => {
    const before = message.getFlag(SYS_ID, "used") ?? {};
    const used = { ...before, ...getChange(before) };
    const actorId = fromUuidSync(message.system.actorUuid)?.id ?? "";
    const content = await renderCheckCard(message.system.toObject(), message.rolls[0], {
      actorId,
      used
    });
    await message.update({ content, [`flags.${SYS_ID}.used`]: used });
  });
}

/**
 * A roll's TN changes as one line, "Fatigued +5, Armor Piercing arrow ignores armor -12": the check dialog's TN hint,
 * and inside the card's TN note (decision 17, #115).
 * @param {{label: string, value: number}[]} changes
 * @returns {string}
 */
export function formatTnChanges(changes) {
  return changes.map(c => `${c.label} ${formatModifier({ total: c.value })}`).join(", ");
}

/**
 * The "+2k1 +5"-style text for a modifier.
 * @param {{roll?: number, keep?: number, total?: number}} modifier
 * @returns {string}
 */
export function formatModifier({ roll = 0, keep = 0, total = 0 }) {
  const parts = [];
  if (roll || keep) {
    parts.push(`${roll >= 0 ? "+" : ""}${roll}k${keep}`);
  }
  if (total) {
    parts.push(`${total > 0 ? "+" : ""}${total}`);
  }
  return parts.join(" ");
}

/**
 * What the card shows of its use, as record lines: that the hit's damage was rolled, whom a damage roll was applied
 * to, which offered conditions were applied, and that the grapple started. The buttons stay as they are, so each can
 * be pressed again, as PF2e's damage buttons can (#223).
 * @param {object} system - RollMessageData source
 * @param {CardUse} used
 * @returns {object} Template context
 */
function buildUseContext(system, used) {
  const applied = used.applied ?? [];
  return {
    damageRolled: Boolean(used.damage),
    appliedNotes: applied.map(a =>
      F("l5r4.ui.combat.appliedTo", { name: a.name, wounds: a.wounds })
    ),
    conditions: (system.conditions ?? []).map((condition, index) => ({
      ...condition,
      applied: (used.conditions ?? []).includes(index)
    })),
    grappleStarted: Boolean(used.grapple)
  };
}

/**
 * What the card shows of its TN: the TN, or for an attack without one the reason it shows no hit or miss and no damage
 * (#142); the Raises line, and the Raises a roll with no TN still shows for a Contested Roll to count; the TN changes;
 * and the Free Raises left.
 * @param {object} system - RollMessageData source
 * @returns {object} Template context
 */
function buildTnContext(system) {
  const noTn = system.tn.effective === null;
  return {
    tn: noTn ? null : system.tn,
    noTnNote: noTn && system.kind === "attack" ? T("l5r4.ui.combat.attackNoTn") : "",
    raisesText: formatRaisesNote(system),
    raisesWithoutTn: noTn ? system.tn.raises : 0,
    tnChanges: system.tn.modifiers?.length
      ? F("l5r4.ui.check.tnChangesNote", { changes: formatTnChanges(system.tn.modifiers) })
      : "",
    freeRaisesLeft: system.tn.freeRaises - system.tn.freeRaisesToTN
  };
}

/**
 * The card's Raises line: for an attack, what its declared Raises and the Free Raises not spent on the TN paid for,
 * maneuvers or Increased Damage (#136, #157); for any other roll with a TN, the count. Empty with no Raises to tell
 * or no TN.
 * game-rules/38_maneuvers.md, p.87
 * @param {object} system - RollMessageData source
 * @returns {string}
 */
function formatRaisesNote(system) {
  const { raises: count, freeRaises, freeRaisesToTN, effective } = system.tn;
  const free = system.kind === "attack" ? freeRaises - freeRaisesToTN : 0;
  if (!(count || free) || effective === null) {
    return "";
  }
  if (system.kind !== "attack") {
    return F("l5r4.ui.check.raisesNote", { count });
  }
  const { cost: maneuvers, increasedDamage: damage } = system.maneuvers;
  return free
    ? F("l5r4.ui.check.raisesFreeAttackNote", { count, free, maneuvers, damage })
    : F("l5r4.ui.check.raisesAttackNote", { count, maneuvers, damage });
}

/**
 * The line an attack's card shows for the maneuvers it declared when it did not hit: they failed with a miss (#136),
 * and are only listed when the attack had no TN, so neither hit nor missed (#237). None when it declared none, and on
 * any roll that is not an attack.
 * game-rules/38_maneuvers.md, p.86-87
 * @param {object} maneuvers
 * @param {boolean|null} success - The attack's outcome: false a miss, null no TN
 * @returns {string[]}
 */
function formatUnhitManeuvers(maneuvers, success) {
  const declared = [];
  if (maneuvers.calledShot) {
    declared.push(
      F("l5r4.ui.combat.calledShotDeclared", {
        raises: maneuvers.calledShot,
        location: maneuvers.location || T("l5r4.ui.combat.calledShotUnnamed")
      })
    );
  }
  for (const key of ["feint", "knockdown", "disarm", "extraAttack"]) {
    if (maneuvers[key]) {
      declared.push(T(`l5r4.ui.ruleSummary.maneuver.${key}`));
    }
  }
  if (maneuvers.grapple) {
    declared.push(T("l5r4.ui.combat.grapple.title"));
  }
  if (!declared.length) {
    return [];
  }
  const data = { maneuvers: declared.join(", ") };
  return [
    success === null
      ? F("l5r4.ui.combat.maneuversDeclared", data)
      : F("l5r4.ui.combat.maneuversMissed", data)
  ];
}

/**
 * The lines a hit's maneuvers add to its card: what each did, and the Contested Strength roll Knockdown and Disarm
 * call for. A Called Shot's effect is the GM's (STAGE-10 decision 1). A grapple with no target can start no grapple
 * card, so the card says how to go on (#257).
 * game-rules/38_maneuvers.md, p.86-87
 * game-rules/40_grappling.md, p.88
 * @param {object} maneuvers
 * @param {boolean} targeted - Whether the attack had a target
 * @returns {string[]}
 */
function formatManeuverNotes(maneuvers, targeted) {
  const notes = [];
  if (maneuvers.grapple && !targeted) {
    notes.push(T("l5r4.ui.combat.grappleNoTarget"));
  }
  if (maneuvers.calledShot) {
    notes.push(
      F("l5r4.ui.combat.calledShotNote", {
        raises: maneuvers.calledShot,
        location: maneuvers.location || T("l5r4.ui.combat.calledShotUnnamed")
      })
    );
  }
  if (maneuvers.feint) {
    notes.push(T("l5r4.ui.combat.feintNote"));
  }
  if (maneuvers.increasedDamage) {
    notes.push(F("l5r4.ui.combat.increasedDamageNote", { dice: maneuvers.increasedDamage }));
  }
  if (maneuvers.knockdown) {
    notes.push(T("l5r4.ui.combat.knockdownNote"));
  }
  if (maneuvers.disarm) {
    notes.push(T("l5r4.ui.combat.disarmNote"));
  }
  if (maneuvers.extraAttack) {
    notes.push(T("l5r4.ui.combat.extraAttackNote"));
  }
  return notes;
}

/**
 * Whether a roll leaves a choice of which dice to keep: one Roll & Keep term that dropped a die. A roll that kept every
 * die it rolled has none to choose (#275).
 * game-rules/23_roll_and_keep.md, p.75
 * @param {Roll} roll
 * @returns {boolean}
 */
function hasKeepChoice(roll) {
  return roll.dice.length === 1 && getKeepableDice(roll.dice[0].results).some(die => !die.kept);
}
