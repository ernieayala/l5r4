/**
 * @module services/dice/rolls/ring-roll
 * @description A Ring Roll through the roll pipeline (module/services/dice/check/roll-check.js): roll and keep the
 * Ring. The dialog can turn it into a Spell Casting Roll without a spell item: ticking "Cast a spell" redraws the
 * dialog as a Spell Casting Roll, with what was entered kept, so the rules written for spells apply and are offered
 * (Ernie's ruling, #194). The School Rank, plus 1 with an Affinity or minus 1 with a Deficiency, joins the rolled
 * dice, and a spell slot is spent before the roll.
 * game-rules/29_types_of_rolls.md, p.80
 * game-rules/66_magic_and_spell_casting.md, p.163-164
 */

import { DIALOG_TEMPLATES } from "../../../config/templates.js";
import { F, T } from "../../../utils/localization.js";
import { toInt } from "../../../utils/type-coercion.js";
import {
  getCastingSchoolRank,
  getAffinityDeficiencyModifier
} from "../../../utils/spell-casting.js";
import { formatLabelWithSuffix, formatShiftedLabel } from "../check/message-data.js";
import { rollCheck } from "../check/roll-check.js";
import { getSlotDialogData, spendChosenSlot, updateReturnedSlot } from "../check/spell-slots.js";
import { getRollActor } from "../resources/void-points.js";

/**
 * Executes a Ring Roll, or a Spell Casting Roll when the dialog asks for one.
 *
 * @param {object} options
 * @param {number} [options.ringRank=null] - The Ring's rank
 * @param {string} [options.ringName=null] - Display name of the Ring
 * @param {string} [options.ringKey=null] - Ring key ("fire", "void", ...)
 * @param {boolean} [options.askForOptions=true] - Show the roll dialog (Shift-click skips it)
 * @param {L5R4Actor} [options.actor=null] - The roller
 * @returns {Promise<ChatMessage|null>} The posted message, or null when cancelled or casting is blocked
 */
export async function rollRing({
  ringRank = null,
  ringName = null,
  ringKey = null,
  askForOptions = true,
  actor = null
} = {}) {
  const roller = getRollActor(actor);
  const ring = String(ringKey ?? "void").toLowerCase();
  const roll = { roller, ring, rank: toInt(ringRank), ringName, askForOptions };
  let drawn = { cast: false, values: null };
  // Each pass shows one dialog; ticking or unticking "Cast a spell" closes it and asks for the redraw
  for (;;) {
    let redraw = null;
    const message = await rollCheck(buildRingRequest(roll, drawn, next => (redraw = next)));
    if (!redraw) {
      return message;
    }
    drawn = redraw;
  }
}

/**
 * The check a Ring Roll's dialog asks for: a Ring Roll, or with "Cast a spell" ticked a Spell Casting Roll, whose
 * `spell` selector and `check:spell` option let the spell rules apply (#194).
 * game-rules/29_types_of_rolls.md, p.80
 * game-rules/66_magic_and_spell_casting.md, p.163-164
 * @param {{roller: L5R4Actor, ring: string, rank: number, ringName: string, askForOptions: boolean}} roll
 * @param {{cast: boolean, values: Record<string, string|boolean>|null}} drawn - Whether this dialog casts, and what
 *   the dialog before it held
 * @param {function({cast: boolean, values: object}): void} onRedraw - Called when the box changes
 * @returns {import("../check/roll-check.js").CheckRequest}
 */
function buildRingRequest({ roller, ring, rank, ringName, askForOptions }, drawn, onRedraw) {
  const affinity = getAffinityDeficiencyModifier(roller, ring);
  return {
    actor: roller,
    kind: drawn.cast ? "spell" : "ring",
    label: F("l5r4.ui.mechanics.rolls.ringRollLabel", { element: ringName }),
    base: { roll: rank, keep: rank },
    ring,
    askForOptions,
    extras: {
      template: DIALOG_TEMPLATES.checkRing,
      data: {
        ...getSlotDialogData(roller, ring),
        affinity: affinity > 0,
        deficiency: affinity < 0,
        spellCasting: drawn.cast
      },
      bind: form => {
        bindCastSwitch(form, drawn.values, onRedraw);
        bindCastingRank(form, roller, { ringName });
      }
    },
    ...buildCastingHooks(roller, { ring, ringName })
  };
}

/**
 * The Ring Roll's hooks for a Spell Casting Roll the dialog asks for: before the roll, the School Rank is checked,
 * the slot is spent (Ernie's ruling), and the School Rank joins the rolled dice; a cast that stops before it rolls
 * gives the slot back.
 * game-rules/66_magic_and_spell_casting.md, p.163-164
 * @param {L5R4Actor} roller - The roller
 * @param {{ring: string, ringName: string}} ringData - The Ring's key and display name
 * @returns {{preview: Function, prepare: Function, cancel: Function}} rollCheck's `preview`, `prepare`, and `cancel`
 */
function buildCastingHooks(roller, { ring, ringName }) {
  let slotPath = null;
  return {
    // The School Rank a cast adds, for the dialog's Pool line, while the cast can be made (#236)
    preview: choices => {
      const schoolRank = getCastingSchoolRank(roller);
      const shift = getCastingShift(choices);
      return choices.spellCasting && !getCastingRankRefusal(schoolRank, shift, ringName)
        ? { modifiers: [buildCastingModifier({ schoolRank, shift })] }
        : {};
    },
    prepare: async choices => {
      if (!choices.spellCasting) {
        return {};
      }
      const ranks = validateCastingRank(roller, choices, { ringName });
      if (!ranks) {
        return null;
      }
      const slot = await spendChosenSlot(roller, ring, choices.slot);
      if (!slot) {
        return null;
      }
      slotPath = slot.path;
      return buildCastingTerms(ranks, slot);
    },
    cancel: () => updateReturnedSlot(roller, slotPath)
  };
}

/**
 * Fill the redrawn dialog with what the one before it held, then redraw it once more when "Cast a spell" changes:
 * the values are read, the dialog closes (rollCheck stops with nothing spent), and `onRedraw` asks for the other kind.
 * The modifier and substitution rows are left as the new kind offers them, since their rows differ (#194).
 * @param {HTMLFormElement} form - The roll dialog's form
 * @param {Record<string, string|boolean>|null} values - The fields of the dialog before, by name
 * @param {function({cast: boolean, values: object}): void} onRedraw
 */
function bindCastSwitch(form, values, onRedraw) {
  // Each carried field back as it was, with a change event so the dialog's live parts follow
  for (const field of form.elements) {
    if (!values || !isCarriedField(field.name) || !Object.hasOwn(values, field.name)) {
      continue;
    }
    field[field.type === "checkbox" ? "checked" : "value"] = values[field.name];
    field.dispatchEvent(new Event("change", { bubbles: true }));
  }
  form.elements.spellCasting.addEventListener("change", event => {
    onRedraw({ cast: event.target.checked, values: formValuesOf(form) });
    const dialog = [...foundry.applications.instances.values()].find(app =>
      app.element?.contains(form)
    );
    dialog?.close();
  });
}

/**
 * Keep the dialog's cast possible while it is open (#141): while "Cast a spell" is ticked and the School Rank, with
 * the Affinity or Deficiency ticked, is 0 or less, the reason shows and Roll is disabled until either changes.
 * game-rules/66_magic_and_spell_casting.md, p.163-164
 * @param {HTMLFormElement} form - The roll dialog's form
 * @param {L5R4Actor} roller - The roller
 * @param {{ringName: string}} ringData - The Ring's display name
 */
function bindCastingRank(form, roller, { ringName }) {
  const schoolRank = getCastingSchoolRank(roller);
  const warning = form.querySelector("[data-casting-blocked]");
  const roll = form.querySelector("[data-action='ok']");
  const update = () => {
    const { spellCasting, affinity, deficiency } = form.elements;
    const shift = getCastingShift({ affinity: affinity.checked, deficiency: deficiency.checked });
    const reason = spellCasting.checked ? getCastingRankRefusal(schoolRank, shift, ringName) : "";
    warning.hidden = !reason;
    warning.querySelector("[data-casting-blocked-text]").textContent = reason;
    roll.disabled = Boolean(reason);
  };
  form.addEventListener("change", update);
  update();
}

/**
 * The School Rank a Spell Casting Roll adds, shifted by the Affinity or Deficiency the dialog marks; a rank of 0 or
 * less blocks the cast with a warning. The dialog keeps Roll disabled for such a cast (bindCastingRank), so this
 * guards the form's values as they arrive.
 * game-rules/66_magic_and_spell_casting.md, p.163-164
 * @param {L5R4Actor} roller - The roller
 * @param {object} choices - The roll dialog's choices
 * @param {{ringName: string}} ringData - The Ring's display name
 * @returns {{schoolRank: number, shift: number}|null} null when the cast is blocked
 */
function validateCastingRank(roller, choices, { ringName }) {
  const schoolRank = getCastingSchoolRank(roller);
  const shift = getCastingShift(choices);
  const refusal = getCastingRankRefusal(schoolRank, shift, ringName);
  if (refusal) {
    ui.notifications?.warn(refusal);
    return null;
  }
  return { schoolRank, shift };
}

/**
 * The School Rank shift the dialog's Affinity and Deficiency make: +1, -1, or 0 with both or neither.
 * game-rules/66_magic_and_spell_casting.md, p.163
 * @param {{affinity?: boolean, deficiency?: boolean}} choices
 * @returns {number}
 */
function getCastingShift({ affinity, deficiency }) {
  return (affinity ? 1 : 0) - (deficiency ? 1 : 0);
}

/**
 * Why a Spell Casting Roll cannot be made at this School Rank and shift: the rank is 0 or less. Empty when it can.
 * game-rules/66_magic_and_spell_casting.md, p.163-164
 * @param {number} schoolRank - The caster's School Rank
 * @param {number} shift - The Affinity or Deficiency shift
 * @param {string} ringName - The Ring's display name
 * @returns {string}
 */
function getCastingRankRefusal(schoolRank, shift, ringName) {
  if (schoolRank + shift > 0) {
    return "";
  }
  return shift < 0
    ? F("l5r4.ui.notifications.deficiencyBlocksCasting", { ring: ringName })
    : T("l5r4.ui.notifications.schoolRankZero");
}

/**
 * Whether the redraw carries a field over: every named field but "Cast a spell" itself and the modifier and
 * substitution rows, which differ by kind.
 * @param {string} name - The field's name
 * @returns {boolean}
 */
function isCarriedField(name) {
  return Boolean(name) && name !== "spellCasting" && !/^(modifier|substitute)\./.test(name);
}

/**
 * The dialog's carried fields by name: a checkbox's ticked state, any other field's value.
 * @param {HTMLFormElement} form
 * @returns {Record<string, string|boolean>}
 */
function formValuesOf(form) {
  const values = {};
  for (const field of form.elements) {
    if (isCarriedField(field.name)) {
      values[field.name] = field.type === "checkbox" ? field.checked : field.value;
    }
  }
  return values;
}

/**
 * What a Spell Casting Roll adds to the Ring Roll: the shifted School Rank as rolled dice, and a label naming the
 * cast, its Affinity or Deficiency, and its slot.
 * @param {{schoolRank: number, shift: number}} ranks - The School Rank and its shift
 * @param {{label: string}} slot - The slot to spend
 * @returns {{modifiers: object[], labelSuffix: string}} rollCheck's `prepare` result
 */
function buildCastingTerms({ schoolRank, shift }, slot) {
  const casting = formatShiftedLabel(T("l5r4.ui.mechanics.rolls.castingSuffix"), shift);
  return {
    modifiers: [buildCastingModifier({ schoolRank, shift })],
    labelSuffix: formatLabelWithSuffix(casting, slot.label)
  };
}

/**
 * The shifted School Rank a Spell Casting Roll rolls on top of the Ring, as a modifier.
 * game-rules/66_magic_and_spell_casting.md, p.163-164
 * @param {{schoolRank: number, shift: number}} ranks - The School Rank and its shift
 * @returns {object}
 */
function buildCastingModifier({ schoolRank, shift }) {
  return {
    label: T("l5r4.ui.check.schoolRank"),
    roll: schoolRank + shift,
    keep: 0,
    total: 0,
    enabled: true
  };
}
