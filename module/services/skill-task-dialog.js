/**
 * @module services/skill-task-dialog
 * @description The GM's Skill task dialog (templates/dialogs/skill-task-dialog.hbs): the Skill, the Trait, an optional
 * TN, the kind of Cooperative roll, the single roller, and which of the selected characters take part, all ticked at
 * first. Post task waits until the form holds a task the card can run (#276).
 * game-rules/30_skill_rolls_expanded.md, p.81
 */

import { TRAIT_KEYS } from "../config/reference-data.js";
import { DIALOG_TEMPLATES } from "../config/templates.js";
import { T } from "../utils/localization.js";
import { COOPERATIVE_KINDS } from "../utils/skill-task.js";
import { toInt } from "../utils/type-coercion.js";
import { askPrompt, bindSubmitCheck } from "./dialog.js";

/**
 * What a Skill task asks for.
 * @typedef {object} SkillTaskSpec
 * @property {string} label - The card's title; empty for "{skill} task"
 * @property {string} skill - The Skill, as its item is named
 * @property {string} trait - A Trait key, or "void"
 * @property {number|null} tn - Each roll's TN, or null for none
 * @property {"none"|"single"|"all"} cooperative - The kind of Cooperative roll
 * @property {Actor[]} participants - The characters taking part, at least one
 * @property {Actor} [roller] - The single roller, for that kind
 */

/**
 * Ask the GM for a Skill task for the selected characters.
 * game-rules/30_skill_rolls_expanded.md, p.81
 * @param {Actor[]} actors - The selected characters
 * @returns {Promise<SkillTaskSpec|null>} The task, or null when the dialog is closed
 */
export async function askSkillTask(actors) {
  const specOf = form => buildSkillTaskSpec(form, actors);
  return askPrompt({
    window: { title: T("l5r4.ui.skillTask.title") },
    content: await foundry.applications.handlebars.renderTemplate(
      DIALOG_TEMPLATES.skillTask,
      buildTaskDialogContext(actors)
    ),
    ok: { label: T("l5r4.ui.skillTask.post"), callback: (_event, button) => specOf(button.form) },
    render: (_event, dialog) =>
      bindSubmitCheck(dialog.element.querySelector("form"), form =>
        getSkillTaskRefusal(specOf(form))
      ),
    rejectClose: false,
    modal: true
  });
}

/**
 * The dialog's context: the participants' Skill names to pick from, the Traits and the Void Ring, the kinds, and the
 * participants.
 * @param {Actor[]} actors
 * @returns {object}
 */
function buildTaskDialogContext(actors) {
  const skills = new Set(
    actors.flatMap(actor =>
      actor.items.filter(item => item.type === "skill").map(item => item.name)
    )
  );
  return {
    formId: foundry.utils.randomID(),
    skills: [...skills].sort((a, b) => a.localeCompare(b)),
    traits: [
      ...TRAIT_KEYS.map(key => ({ value: key, label: T(`l5r4.ui.mechanics.traits.${key}`) })),
      { value: "void", label: T("l5r4.ui.mechanics.rings.void") }
    ],
    kinds: COOPERATIVE_KINDS.map(kind => ({
      value: kind,
      label: T(`l5r4.ui.skillTask.kind.${kind}`)
    })),
    participants: actors.map(actor => ({ uuid: actor.uuid, name: actor.name }))
  };
}

/**
 * The task the dialog's form holds. The form is user input, so each value is read as text or a number here and
 * checked by getSkillTaskRefusal.
 * @param {HTMLFormElement} form
 * @param {Actor[]} actors - The characters the dialog lists, in order
 * @returns {SkillTaskSpec}
 */
function buildSkillTaskSpec(form, actors) {
  const { elements } = form;
  const tn = toInt(elements.tn.value, 0);
  return {
    label: elements.label.value.trim(),
    skill: elements.skill.value.trim(),
    trait: elements.trait.value,
    tn: tn > 0 ? tn : null,
    cooperative: elements.cooperative.value,
    participants: actors.filter((_actor, i) => elements[`participant.${i}`].checked),
    roller: actors.find(actor => actor.uuid === elements.roller.value)
  };
}

/**
 * Why a task cannot be posted yet: no Skill, no Trait, no kind of Cooperative roll, fewer than two characters for
 * one, or a single roller who does not take part. Empty when it can.
 * @param {SkillTaskSpec} spec
 * @returns {string}
 */
function getSkillTaskRefusal(spec) {
  if (!spec.skill) {
    return T("l5r4.ui.skillTask.needSkill");
  }
  if (!spec.trait) {
    return T("l5r4.ui.skillTask.needTrait");
  }
  if (spec.cooperative === "none") {
    return T("l5r4.ui.skillTask.needKind");
  }
  if (spec.participants.length < 2) {
    return T("l5r4.ui.skillTask.needTwo");
  }
  if (spec.cooperative === "single" && !spec.participants.includes(spec.roller)) {
    return T("l5r4.ui.skillTask.needRoller");
  }
  return "";
}
