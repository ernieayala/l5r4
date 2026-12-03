/**
 * @module services/skill-task
 * @description The Skill task card: a Cooperative or Cumulative Skill Roll as a flow card
 * (module/services/combat/flow.js). The GM starts it from the token controls for the characters taking part
 * (module/services/skill-task-dialog.js). Each roller rolls from the card through the check dialog, where a Cooperative
 * bonus is a modifier the roller can leave off; Shift skips the dialog. Only the characters the GM named roll, and the
 * GM adds or removes them on the card. A Cumulative task takes each roll that meets the TN of each roll off its large
 * TN until nothing remains; the GM can change what remains, as for a flubbed roll, and Redo takes back the last roll
 * (#276, #277). What the card shows is module/services/skill-task-card.js.
 * game-rules/30_skill_rolls_expanded.md, p.81
 */

import { SYS_ID } from "../config/constants.js";
import { CHAT_TEMPLATES } from "../config/templates.js";
import { F, T } from "../utils/localization.js";
import { getCooperativeBonus, getWaitingSides, isCountedRoll } from "../utils/skill-task.js";
import {
  buildSkillRequest,
  canActFor,
  getFreshRoll,
  registerFlow,
  startFlow
} from "./combat/flow.js";
import { rollCheck } from "./dice/check/roll-check.js";
import { buildTaskCardContext, rankOf } from "./skill-task-card.js";
import { askSkillTask, askTaskAdjust } from "./skill-task-dialog.js";

/**
 * Add the GM's Skill task button to the token controls, beside the duel's: it asks for a task for the selected
 * tokens' characters and posts its card.
 * @param {Record<string, object>} controls
 */
export function onGetSceneControlButtonsSkillTask(controls) {
  if (!controls.tokens) {
    return;
  }
  const tools = controls.tokens.tools;
  tools[`${SYS_ID}-skill-task`] = {
    name: `${SYS_ID}-skill-task`,
    order: Object.keys(tools).length,
    title: "l5r4.ui.skillTask.start",
    icon: "fa-solid fa-people-group",
    visible: game.user.isGM,
    button: true,
    onChange: () => startSkillTaskFromCanvas()
  };
}

/**
 * Ask the GM for a Skill task for the selected tokens' characters, and post its card.
 * @returns {Promise<ChatMessage|null>} The card, or null when none was posted
 */
export async function startSkillTaskFromCanvas() {
  const actors = getSelectedActors();
  if (!actors.length) {
    ui.notifications?.warn(T("l5r4.ui.skillTask.noParticipants"));
    return null;
  }
  const spec = await askSkillTask(actors);
  return spec ? startSkillTask(spec) : null;
}

/**
 * Post a Skill task card. A flow card is the GM's, so only a GM posts one.
 * game-rules/30_skill_rolls_expanded.md, p.81
 * @param {import("./skill-task-dialog.js").SkillTaskSpec} spec
 * @returns {Promise<ChatMessage|null>} The card, or null for a user who is not a GM
 */
export function startSkillTask(spec) {
  if (!game.user.isGM) {
    ui.notifications?.warn(T("l5r4.ui.notifications.noPermission"));
    return Promise.resolve(null);
  }
  const participants = spec.participants.map(actor => actor.uuid);
  return startFlow(
    "skillTask",
    {
      label: spec.label || F("l5r4.ui.skillTask.defaultName", { skill: spec.skill }),
      skill: spec.skill,
      trait: spec.trait,
      tn: spec.tn,
      cooperative: spec.cooperative,
      roller: Math.max(0, participants.indexOf(spec.roller?.uuid)),
      cumulative: spec.cumulative ? { tn: spec.cumulative.tn, adjust: 0 } : null,
      participants,
      removed: [],
      results: [],
      closed: false
    },
    null
  );
}

registerFlow("skillTask", {
  /**
   * The participant a Roll button acts for.
   * @param {object} state
   * @param {DOMStringMap} dataset
   * @returns {Actor|null}
   */
  actorOf(state, dataset) {
    return fromUuidSync(state.participants[Number(dataset.side)] ?? "") ?? null;
  },

  /**
   * A Roll button: the participant's owner rolls the Skill through the check dialog, the Cooperative bonus a modifier
   * there; Shift skips the dialog.
   * @param {ChatMessage} _card
   * @param {object} state
   * @param {{dataset: DOMStringMap, shiftKey: boolean}} press - The button pressed, and whether Shift was held
   * @returns {Promise<object|null>} The step, or null when nothing rolled
   */
  async click(_card, state, { dataset, shiftKey }) {
    const side = Number(dataset.side);
    const actor = fromUuidSync(state.participants[side] ?? "");
    if (!actor?.isOwner) {
      ui.notifications?.warn(T("l5r4.ui.notifications.noPermission"));
      return null;
    }
    const message = await rollTaskSkill(actor, state, { side, askForOptions: !shiftKey });
    return message ? { action: "roll", side, rollId: message.id } : null;
  },

  /**
   * A GM button on the GM's client: the change to what a Cumulative task still needs, the selected tokens' characters
   * to add, or the participant to remove.
   * @param {ChatMessage} _card
   * @param {object} state
   * @param {{dataset: DOMStringMap}} press - The button pressed
   * @returns {Promise<object|null>} The step, or null when there is none to send
   */
  async gmClick(_card, state, { dataset }) {
    const action = dataset.flowGm;
    if (action === "adjust") {
      const value = await askTaskAdjust();
      return value === null ? null : { action, value };
    }
    if (action === "add") {
      const actors = getSelectedActors()
        .map(actor => actor.uuid)
        .filter(uuid => !state.participants.includes(uuid));
      if (!actors.length) {
        ui.notifications?.warn(T("l5r4.ui.skillTask.noParticipants"));
        return null;
      }
      return { action, actors };
    }
    return action === "remove" ? { action, side: Number(dataset.side) } : null;
  },

  /**
   * A step on the GM: a participant's roll, read from its own message, or the GM's change to the task.
   * @param {object} state
   * @param {object} step
   * @param {ChatMessage} step.card - The task card
   * @param {object} step.data - The step the clicking client sent
   * @param {User} step.user - The requesting user
   * @returns {Promise<object>}
   */
  async step(state, { card, data, user }) {
    if (data.action === "roll") {
      return applyTaskRoll(state, { card, data, user });
    }
    if (!user.isGM) {
      throw new Error("l5r4.ui.requests.gmChangesTask");
    }
    return applyTaskChange(state, data);
  },

  /**
   * A roll that replaces a recorded one (on the GM): each roll stands alone, so it takes the original's place (#169).
   * @param {object} state
   * @param {{originalId: string, roll: ChatMessage}} replacement
   * @returns {Promise<object|null>} null when the card holds no such roll
   */
  async replace(state, { originalId, roll }) {
    const i = state.results.findIndex(result => result.id === originalId);
    if (i < 0) {
      return null;
    }
    state.results[i] = buildTaskResult(state.results[i].side, roll);
    return state;
  },

  /**
   * The GM's Redo: take back the last roll recorded, so that participant rolls again; a closed task opens again.
   * @param {object} state
   * @returns {object}
   */
  redo(state) {
    state.results.pop();
    state.closed = false;
    return state;
  },

  /**
   * The GM's Close task: no one rolls on it any more.
   * @param {object} state
   * @returns {Promise<object>}
   */
  async end(state) {
    state.closed = true;
    return state;
  },

  /**
   * The card's HTML (module/services/skill-task-card.js).
   * @param {object} state
   * @returns {Promise<string>}
   */
  render(state) {
    return foundry.applications.handlebars.renderTemplate(
      CHAT_TEMPLATES.flowCard,
      buildTaskCardContext(state)
    );
  }
});

/**
 * Record a participant's roll on the GM: by a participant the task lets roll now, a fresh roll of its own.
 * game-rules/30_skill_rolls_expanded.md, p.81
 * @param {object} state
 * @param {{card: ChatMessage, data: object, user: User}} step
 * @returns {object} The state
 */
function applyTaskRoll(state, { card, data, user }) {
  const side = Number(data.side);
  const actor = fromUuidSync(state.participants[side] ?? "");
  if (!canActFor(user, actor) || !getWaitingSides(state).includes(side)) {
    throw new Error("l5r4.ui.requests.notYourTaskRoll");
  }
  const roll = getFreshRoll(card, state, { rollId: data.rollId, actor, kinds: ["skill"] });
  state.results.push(buildTaskResult(side, roll));
  return state;
}

/**
 * The GM's change to a task, checked on the GM since it comes from a client: a whole number added to what a
 * Cumulative task still needs, characters that are actors and not already taking part, or a participant still taking
 * part to remove. A removed participant's rolls stay on the card.
 * @param {object} state
 * @param {object} data - The step
 * @returns {object} The state
 */
function applyTaskChange(state, data) {
  if (data.action === "adjust" && state.cumulative && Number.isInteger(data.value)) {
    state.cumulative.adjust += data.value;
    return state;
  }
  if (data.action === "add" && Array.isArray(data.actors)) {
    const added = data.actors.map(String).filter(uuid => !state.participants.includes(uuid));
    if (added.every(uuid => fromUuidSync(uuid)?.documentName === "Actor")) {
      state.participants.push(...added);
      return state;
    }
  }
  const side = Number(data.side);
  if (data.action === "remove" && state.participants[side] && !state.removed.includes(side)) {
    state.removed.push(side);
    return state;
  }
  throw new Error("l5r4.ui.requests.unknownAction");
}

/**
 * Roll the task's Skill for a participant: the Skill with the task's Trait, against the TN of each roll, with the
 * Cooperative bonus as a modifier and the roll options that mark it, so a Mastery Ability for such rolls applies
 * (Engineering and Sailing).
 * game-rules/30_skill_rolls_expanded.md, p.81
 * game-rules/61_merchant_skills.md, p.143-144
 * @param {Actor} actor - The participant
 * @param {object} state - The task's state
 * @param {{side: number, askForOptions: boolean}} roll - The participant's index, and whether to show the dialog
 * @returns {Promise<ChatMessage|null>}
 */
function rollTaskSkill(actor, state, { side, askForOptions }) {
  const ranks = state.participants.map(uuid => rankOf(fromUuidSync(uuid), state.skill));
  const bonus = getCooperativeBonus({ ...state, ranks }, side);
  const bonusLabel =
    state.cooperative === "single"
      ? "l5r4.ui.skillTask.bonusRanks"
      : "l5r4.ui.skillTask.bonusHighest";
  return rollCheck({
    ...buildSkillRequest(actor, state.skill.toLowerCase(), state.trait),
    kind: "skill",
    label: F("l5r4.ui.skillTask.rollLabel", { label: state.label, name: actor.name }),
    ...(state.tn ? { tn: state.tn } : {}),
    options: [
      ...(state.cooperative === "none" ? [] : ["task:cooperative"]),
      ...(state.cumulative ? ["task:cumulative"] : [])
    ],
    modifiers: bonus ? [{ label: T(bonusLabel), total: bonus }] : [],
    askForOptions
  });
}

/**
 * A participant's roll as the card records it: whether it counts against a Cumulative task comes from its outcome.
 * game-rules/30_skill_rolls_expanded.md, p.81
 * @param {number} side - The participant's index
 * @param {ChatMessage} roll
 * @returns {{side: number, id: string, total: number, success: boolean|null, counts: boolean}}
 */
function buildTaskResult(side, roll) {
  const { total, success } = roll.system.outcome;
  return { side, id: roll.id, total, success, counts: isCountedRoll(success) };
}

/**
 * The characters of the GM's selected tokens, each once.
 * @returns {Actor[]}
 */
function getSelectedActors() {
  return [...new Set(canvas.tokens.controlled.map(token => token.actor).filter(Boolean))];
}
