/**
 * @module services/dice/check/chat-actions
 * @description What a `roll` message can do after it posts, rebuilt from its stored context
 * (module/data/chat/roll-message-data.js), never from the card's HTML: roll the attack's damage, put an offered
 * condition on the target, re-roll keeping the better total, and settle a Contested Roll against the previous roll by
 * someone else. The card's Honor Roll button calls module/services/dice/check/honor-roll.js.
 * game-rules/29_types_of_rolls.md, p.80
 */

import { CHAT_TEMPLATES, DIALOG_TEMPLATES } from "../../../config/templates.js";
import { F, T } from "../../../utils/localization.js";
import { toInt } from "../../../utils/type-coercion.js";
import { getContestResult, getCheckResult, getPoolFormula } from "../../../utils/check.js";
import { hideUnusable, on } from "../../../utils/dom.js";
import {
  buildKeptResults,
  getKeepChoiceRefusal,
  getKeepableDice
} from "../../../utils/kept-dice.js";
import { askPrompt, bindSubmitCheck } from "../../dialog.js";
import { applyEffectAnywhere } from "../../effects/apply.js";
import { rollDamageFromAttack } from "../../combat/damage-roll.js";
import { applyReroll } from "../../combat/replacement.js";
import { hasHonorToCall, renderCheckCard, updateCheckCardUse } from "./card.js";
import { hasHonorRollLeft, rollHonor } from "./honor-roll.js";

/**
 * Roll damage for a hit from its attack's stored context (module/services/combat/damage-roll.js); the attack card then
 * says its damage was rolled (#140).
 * @param {ChatMessage} message - A `roll` message of kind "attack"
 * @param {{askForOptions?: boolean}} [options]
 * @returns {Promise<ChatMessage|null>}
 */
export async function rollDamageFromMessage(message, options = {}) {
  const damage = await rollDamageFromAttack(message, options);
  if (damage) {
    await updateCheckCardUse(message, () => ({ damage: damage.id }));
  }
  return damage;
}

/**
 * Re-roll a check with the same pool and keep the better total, as an ability that grants a re-roll allows. No
 * Void Point is spent again; the TN and Raises stand. The re-roll takes the original's place in the duel, grapple, Fear
 * test, or contest that recorded it (#169).
 * @param {ChatMessage} message - A `roll` message
 * @returns {Promise<ChatMessage|null>}
 */
export async function rollAgainKeepBetter(message) {
  const actor = rollActor(message);
  if (!canAct(actor)) {
    return null;
  }
  const roll = new foundry.dice.Roll(getPoolFormula(message.system.pool));
  await roll.evaluate();
  const kept = roll.total >= message.system.outcome.total ? roll : message.rolls[0];
  return postReplacingRoll(message, foundry.dice.Roll.fromData(kept.toJSON()), {
    label: F("l5r4.ui.check.rerolledLabel", { label: message.system.label }),
    rerollOf: message.id
  });
}

/**
 * Keep other dice of a roll: the roller (or the GM) ticks which of the same dice count, as many as the roll keeps, and
 * a card with that total posts. Keeping the highest is the usual choice, not a rule; a player may keep lower dice, even
 * to fail (#275). The new card takes the original's place in the duel, grapple, Fear test, or contest that recorded
 * it; choosing again on it undoes the choice.
 * game-rules/23_roll_and_keep.md, p.75
 * @param {ChatMessage} message - A `roll` message
 * @returns {Promise<ChatMessage|null>} The new card, or null when the dialog is closed or the user may not choose
 */
export async function postKeptDiceChoice(message) {
  const actor = rollActor(message);
  if (!canAct(actor)) {
    return null;
  }
  const roll = message.rolls[0];
  const chosen = await askKeptDice(message.system.label, roll.dice[0].results);
  if (!chosen) {
    return null;
  }
  const data = roll.toJSON();
  const term = roll.terms.indexOf(roll.dice[0]);
  data.terms[term].results = buildKeptResults(data.terms[term].results, chosen);
  const kept = foundry.dice.Roll.fromData(data);
  kept._total = kept._evaluateTotal();
  // A card whose dice were chosen already keeps its label, so choosing again adds no second suffix
  const { label, keptDiceOf } = message.system;
  return postReplacingRoll(message, kept, {
    label: keptDiceOf ? label : F("l5r4.ui.check.keptDice.label", { label }),
    keptDiceOf: message.id
  });
}

/**
 * The latest `roll` message before this one by a different actor.
 * @param {ChatMessage} message
 * @returns {ChatMessage|null}
 */
export function previousOpponentRollOf(message) {
  const messages = game.messages.contents;
  for (let i = messages.indexOf(message) - 1; i >= 0; i--) {
    const other = messages[i];
    if (other.type === "roll" && other.system.actorUuid !== message.system.actorUuid) {
      return other;
    }
  }
  return null;
}

/**
 * Settle a Contested Roll between two roll messages: the higher total wins; Raises declared on either must beat the
 * other by 5 each; a tie is re-rolled.
 * game-rules/29_types_of_rolls.md, p.80
 * @param {ChatMessage} message
 * @param {ChatMessage} opponent
 * @returns {Promise<ChatMessage>}
 */
export async function postContestedRoll(message, opponent) {
  const entries = [message, opponent].map(m => ({
    id: m.id,
    name: m.speaker.alias,
    total: m.system.outcome.total,
    raises: m.system.tn.raises
  }));
  const result = getContestResult(entries);
  const verdict = result.tie
    ? T("l5r4.ui.check.contestTie")
    : F("l5r4.ui.check.contestWinner", {
        name: entries.find(e => e.id === result.winner).name
      });
  return ChatMessage.create({
    speaker: message.speaker,
    content: await foundry.applications.handlebars.renderTemplate(CHAT_TEMPLATES.contest, {
      entries,
      verdict
    })
  });
}

/**
 * Put a condition the roll's ApplyCondition rules offer on its target. The roll must have succeeded; the condition
 * comes from the stored context by index, never from the card. A target the user does not own gets it through the
 * active GM. The card records that it was applied. Pressing again applies it again, which refreshes the one the
 * target holds rather than stacking a second (#177), so a condition removed by mistake can be put back (#223).
 * @param {ChatMessage} message - A `roll` message
 * @param {number} index - Index into `system.conditions`
 * @returns {Promise<void>}
 */
export async function applyConditionFromMessage(message, index) {
  const entry = message.system.conditions[index];
  const target = message.system.target.uuid ? await fromUuid(message.system.target.uuid) : null;
  if (!entry || !target || message.system.outcome.success !== true) {
    return;
  }
  if (!canAct(rollActor(message))) {
    return;
  }
  await applyEffectAnywhere(target, entry.condition, {
    ...(entry.level === null ? {} : { level: entry.level }),
    // The roll the GM's client checks before it puts the condition on a target the user does not own (#162)
    proof: { kind: "roll", messageId: message.id, index }
  });
  await updateCheckCardUse(message, ({ conditions = [] }) => ({
    conditions: conditions.includes(index) ? conditions : [...conditions, index]
  }));
}

/**
 * Wire a rendered `roll` card's damage, condition, and Honor Roll buttons, shown only to the roller's owner (#112), and
 * its Choose kept dice button, shown to the roller's owner and the GM (#275).
 * @param {ChatMessage} message
 * @param {HTMLElement} html
 */
export function bindCheckCard(message, html) {
  if (message.type !== "roll") {
    return;
  }
  const actor = rollActor(message);
  const isRollers = Boolean(actor?.isOwner);
  hideUnusable(
    html,
    "[data-action='check-damage'], [data-action='apply-condition']",
    () => isRollers
  );
  hideUnusable(html, "[data-action='honor-roll']", () => isRollers && canCallHonor(actor));
  hideUnusable(html, "[data-action='choose-kept-dice']", () => isRollers || game.user.isGM);
  onCardButton(html, "check-damage", event =>
    rollDamageFromMessage(message, { askForOptions: !event.shiftKey })
  );
  onCardButton(html, "apply-condition", (_event, button) =>
    applyConditionFromMessage(message, toInt(button.dataset.index))
  );
  onCardButton(html, "honor-roll", () => rollHonor(message));
  onCardButton(html, "choose-kept-dice", () => postKeptDiceChoice(message));
}

/**
 * Context menu entries for `roll` messages: re-roll keeping the better total, and contest the previous roll by
 * someone else.
 * @param {HTMLElement} _app
 * @param {object[]} options - Entries of the chat log's context menu, extended in place
 */
export function onGetChatMessageContextOptions(_app, options) {
  const messageOf = li => game.messages.get(li.dataset.messageId);
  options.push(
    {
      label: "l5r4.ui.check.rerollKeepBetter",
      icon: "fa-solid fa-dice",
      visible: li => {
        const message = messageOf(li);
        return message?.type === "roll" && message.isAuthor;
      },
      onClick: (_event, li) => rollAgainKeepBetter(messageOf(li))
    },
    {
      label: "l5r4.ui.check.contest",
      icon: "fa-solid fa-scale-balanced",
      visible: li => {
        const message = messageOf(li);
        return message?.type === "roll" && Boolean(previousOpponentRollOf(message));
      },
      onClick: (_event, li) => {
        const message = messageOf(li);
        return postContestedRoll(message, previousOpponentRollOf(message));
      }
    }
  );
}

/**
 * The actor a roll message belongs to, resolved from its stored UUID.
 * @param {ChatMessage} message
 * @returns {Actor|null}
 */
function rollActor(message) {
  return fromUuidSync(message.system.actorUuid) ?? null;
}

/**
 * Whether the current user may act for the roll's actor.
 * @param {Actor|null} actor
 * @returns {boolean}
 */
function canAct(actor) {
  if (actor?.isOwner || game.user.isGM) {
    return true;
  }
  // Any of the card's actions, not only damage (#144)
  ui.notifications?.warn(T("l5r4.ui.notifications.noPermissionRoll"));
  return false;
}

/**
 * Whether the current user sees the actor's Honor Roll button: a used Honor Roll leaves none for the player this
 * session (#114); the GM keeps it, to grant another (#223).
 * game-rules/43_honor.md, p.92
 * @param {Actor|null} actor
 * @returns {boolean}
 */
function canCallHonor(actor) {
  return hasHonorRollLeft(actor) || (game.user.isGM && hasHonorToCall(actor));
}

/**
 * Run a card button's action on its click, the link's own navigation prevented.
 * @param {HTMLElement} html - The rendered card
 * @param {string} action - The buttons' `data-action`
 * @param {function(MouseEvent, HTMLElement): unknown} handler - Gets the click and the button
 */
function onCardButton(html, action, handler) {
  on(html, "click", {
    selector: `[data-action='${action}']`,
    handler: (event, button) => {
      event.preventDefault();
      handler(event, button);
    }
  });
}

/**
 * Ask which dice to keep: each die the roller may keep, the kept ones ticked; Keep these dice waits until exactly as
 * many are ticked as the roll keeps.
 * game-rules/23_roll_and_keep.md, p.75
 * @param {string} label - The roll's label, for the title
 * @param {object[]} results - The roll's die results
 * @returns {Promise<number[]|null>} The kept dice by index into the results, or null when the dialog is closed
 */
async function askKeptDice(label, results) {
  const dice = getKeepableDice(results).map((die, i) => ({ ...die, number: i + 1 }));
  const keep = dice.filter(die => die.kept).length;
  const chosenOf = form =>
    dice.filter(die => form.elements[`die.${die.index}`].checked).map(die => die.index);
  return askPrompt({
    window: { title: F("l5r4.ui.check.keptDice.title", { label }) },
    content: await foundry.applications.handlebars.renderTemplate(DIALOG_TEMPLATES.keptDice, {
      formId: foundry.utils.randomID(),
      keep,
      dice
    }),
    ok: {
      label: T("l5r4.ui.check.keptDice.set"),
      callback: (_event, button) => chosenOf(button.form)
    },
    render: (_event, dialog) =>
      bindSubmitCheck(dialog.element.querySelector("form"), form =>
        getKeepChoiceRefusal(chosenOf(form), results)
          ? F("l5r4.ui.check.keptDice.count", { keep })
          : ""
      ),
    rejectClose: false,
    modal: true
  });
}

/**
 * Post a roll that takes another's place: the original's context with a new label and the new total's outcome, linked
 * to the original by the given field, then put in the original's place wherever it was recorded (#169).
 * @param {ChatMessage} message - The roll replaced
 * @param {Roll} roll - The evaluated roll that replaces it
 * @param {{label: string, rerollOf?: string, keptDiceOf?: string}} changes - The label and the link to the original
 * @returns {Promise<ChatMessage>}
 */
async function postReplacingRoll(message, roll, changes) {
  const source = message.system.toObject();
  const outcome = getCheckResult(roll.total, source.tn.effective);
  const system = {
    ...source,
    ...changes,
    outcome: {
      total: roll.total,
      success: outcome?.success ?? null,
      margin: outcome?.margin ?? null
    }
  };
  const content = await renderCheckCard(system, roll, { actorId: rollActor(message)?.id ?? "" });
  const posted = await roll.toMessage({ type: "roll", system, speaker: message.speaker, content });
  await applyReroll(message, posted);
  return posted;
}
