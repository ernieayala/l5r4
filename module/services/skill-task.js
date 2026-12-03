/**
 * @module services/skill-task
 * @description The Skill task card: a Cooperative Skill Roll as a flow card (module/services/combat/flow.js). The GM
 * starts it from the token controls for the characters taking part (module/services/skill-task-dialog.js), picking
 * the Skill, the Trait, an optional TN, and the kind: a single roller helped by the others' Ranks, or everyone
 * rolling, helped by the highest Rank. Each roller rolls from the card through the check dialog, where the Cooperative
 * bonus is a modifier the roller can leave off; Shift skips the dialog. Only the characters the GM named roll (#276).
 * game-rules/30_skill_rolls_expanded.md, p.81
 */

import { SYS_ID } from "../config/constants.js";
import { CHAT_TEMPLATES } from "../config/templates.js";
import { F, T } from "../utils/localization.js";
import { getSkillItem } from "../utils/selectors.js";
import { getCooperativeBonus, getTaskRollers } from "../utils/skill-task.js";
import { toInt } from "../utils/type-coercion.js";
import {
  buildSkillRequest,
  canActFor,
  getFreshRoll,
  registerFlow,
  startFlow
} from "./combat/flow.js";
import { rollCheck } from "./dice/check/roll-check.js";
import { askSkillTask } from "./skill-task-dialog.js";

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
  const actors = [...new Set(canvas.tokens.controlled.map(token => token.actor).filter(Boolean))];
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
      participants,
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
   * Record a participant's roll (on the GM), read from its own message: one roll each, by a participant the task lets
   * roll.
   * @param {object} state
   * @param {object} step
   * @param {ChatMessage} step.card - The task card
   * @param {object} step.data - The step the clicking client sent
   * @param {User} step.user - The requesting user
   * @returns {Promise<object>}
   */
  async step(state, { card, data, user }) {
    const side = Number(data.side);
    const actor = fromUuidSync(state.participants[side] ?? "");
    if (
      data.action !== "roll" ||
      !canActFor(user, actor) ||
      !getWaitingSides(state).includes(side)
    ) {
      throw new Error("l5r4.ui.requests.notYourTaskRoll");
    }
    const roll = getFreshRoll(card, state, { rollId: data.rollId, actor, kinds: ["skill"] });
    state.results.push(buildTaskResult(side, roll));
    return state;
  },

  /**
   * A roll that replaces a recorded one (on the GM): each participant's roll stands alone, so it takes the original's
   * place (#169).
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
   * The GM's Redo: clear the last roll recorded, so that participant rolls again; a closed task opens again.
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
   * The card's HTML: the kind and its bonus, each result so far, a Roll button for each participant still to roll,
   * and the GM's corrections.
   * @param {object} state
   * @returns {Promise<string>}
   */
  async render(state) {
    const names = state.participants.map(uuid => fromUuidSync(uuid)?.name ?? "?");
    const waiting = getWaitingSides(state);
    return foundry.applications.handlebars.renderTemplate(CHAT_TEMPLATES.flowCard, {
      title: state.label,
      stage: formatTaskStage(state, waiting),
      lines: [
        ...formatCooperativeLine(state, names),
        ...state.results.map(result => formatTaskResult(names[result.side], result))
      ],
      buttons: waiting.map(side => ({
        action: "roll",
        label: F("l5r4.ui.skillTask.rollFor", { name: names[side] }),
        data: side
      })),
      gm: {
        redo: state.results.length > 0,
        end: waiting.length > 0,
        endLabel: T("l5r4.ui.skillTask.close")
      }
    });
  }
});

/**
 * Roll the task's Skill for a participant: the Skill with the task's Trait, against the task's TN, with the
 * Cooperative bonus as a modifier and the roll option that marks it, so a Mastery Ability for such rolls applies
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
    options: state.cooperative === "none" ? [] : ["task:cooperative"],
    modifiers: bonus ? [{ label: T(bonusLabel), total: bonus }] : [],
    askForOptions
  });
}

/**
 * A participant's Rank in a Skill, 0 without it or once the participant is gone.
 * @param {Actor|null} actor
 * @param {string} skill
 * @returns {number}
 */
function rankOf(actor, skill) {
  return actor ? toInt(getSkillItem(actor.items, skill)?.system.rank) : 0;
}

/**
 * The participants who may roll now: the task's rollers who have not rolled, none once it is closed.
 * @param {object} state
 * @returns {number[]} Their indexes
 */
function getWaitingSides(state) {
  if (state.closed) {
    return [];
  }
  const rolled = new Set(state.results.map(result => result.side));
  return getTaskRollers({ ...state, count: state.participants.length }).filter(
    side => !rolled.has(side)
  );
}

/**
 * A participant's roll as the card records it.
 * @param {number} side - The participant's index
 * @param {ChatMessage} roll
 * @returns {{side: number, id: string, total: number, success: boolean|null}}
 */
function buildTaskResult(side, roll) {
  const { total, success } = roll.system.outcome;
  return { side, id: roll.id, total, success };
}

/**
 * The card's stage: closed, all rolled, or the kind with the TN.
 * @param {object} state
 * @param {number[]} waiting - The participants still to roll
 * @returns {string}
 */
function formatTaskStage(state, waiting) {
  if (state.closed) {
    return T("l5r4.ui.skillTask.closed");
  }
  if (!waiting.length) {
    return T("l5r4.ui.skillTask.allRolled");
  }
  const kind = T(`l5r4.ui.skillTask.kind.${state.cooperative}`);
  return state.tn ? F("l5r4.ui.skillTask.stageTn", { kind, tn: state.tn }) : kind;
}

/**
 * The line that says who helps whom, from the participants' Ranks now: the single roller and the others' combined
 * Ranks, or the highest Rank the others add. None for a task that is not cooperative.
 * game-rules/30_skill_rolls_expanded.md, p.81
 * @param {object} state
 * @param {string[]} names - The participants' names
 * @returns {string[]} The line, or none
 */
function formatCooperativeLine(state, names) {
  const ranks = state.participants.map(uuid => rankOf(fromUuidSync(uuid), state.skill));
  if (state.cooperative === "single") {
    const bonus = getCooperativeBonus({ ...state, ranks }, state.roller);
    return [F("l5r4.ui.skillTask.helpOne", { name: names[state.roller], bonus })];
  }
  if (state.cooperative === "all") {
    return [F("l5r4.ui.skillTask.helpAll", { rank: Math.max(...ranks) })];
  }
  return [];
}

/**
 * A participant's line: the total, with success or failure against the TN when there is one.
 * @param {string} name
 * @param {{total: number, success: boolean|null}} result
 * @returns {string}
 */
function formatTaskResult(name, { total, success }) {
  if (success === null) {
    return F("l5r4.ui.skillTask.result", { name, total });
  }
  const key = success ? "l5r4.ui.skillTask.resultSuccess" : "l5r4.ui.skillTask.resultFailure";
  return F(key, { name, total });
}
