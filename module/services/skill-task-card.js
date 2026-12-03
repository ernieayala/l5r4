/**
 * @module services/skill-task-card
 * @description What the Skill task card shows (module/services/skill-task.js): its stage, who helps whom, what a
 * Cumulative task still needs, each roll's line, a Roll button for each participant who may roll, and the GM's
 * buttons, all from the task's state and the participants' Ranks now.
 * game-rules/30_skill_rolls_expanded.md, p.81
 */

import { F, T } from "../utils/localization.js";
import { getSkillItem } from "../utils/selectors.js";
import { getCooperativeBonus, getTaskRemaining, getWaitingSides } from "../utils/skill-task.js";
import { toInt } from "../utils/type-coercion.js";

/**
 * A participant's Rank in a Skill, 0 without it or once the participant is gone.
 * @param {Actor|null} actor
 * @param {string} skill
 * @returns {number}
 */
export function rankOf(actor, skill) {
  return actor ? toInt(getSkillItem(actor.items, skill)?.system.rank) : 0;
}

/**
 * The flow card template's context for a task (templates/chat/flow.hbs).
 * @param {object} state - The task's state
 * @returns {object}
 */
export function buildTaskCardContext(state) {
  const names = state.participants.map(uuid => fromUuidSync(uuid)?.name ?? "?");
  const waiting = getWaitingSides(state);
  return {
    title: state.label,
    stage: formatTaskStage(state, waiting),
    lines: [
      ...formatCooperativeLine(state, names),
      ...formatRemainingLine(state),
      ...state.results.map(result => formatTaskResult(names[result.side], result, state)),
      ...state.removed.map(side => F("l5r4.ui.skillTask.removed", { name: names[side] }))
    ],
    buttons: waiting.map(side => ({
      action: "roll",
      label: F("l5r4.ui.skillTask.rollFor", { name: names[side] }),
      data: side
    })),
    gm: {
      actions: buildGmActions(state, names),
      redo: state.results.length > 0,
      end: waiting.length > 0,
      endLabel: T("l5r4.ui.skillTask.close")
    }
  };
}

/**
 * The GM's buttons on an open task: change what a Cumulative task still needs, add the selected tokens' characters,
 * and remove each participant still taking part.
 * @param {object} state
 * @param {string[]} names - The participants' names
 * @returns {{action: string, label: string, data: number|string}[]}
 */
function buildGmActions(state, names) {
  if (state.closed) {
    return [];
  }
  const removed = new Set(state.removed);
  return [
    ...(state.cumulative
      ? [{ action: "adjust", label: T("l5r4.ui.skillTask.adjust"), data: "" }]
      : []),
    { action: "add", label: T("l5r4.ui.skillTask.addSelected"), data: "" },
    ...names.flatMap((name, side) =>
      removed.has(side)
        ? []
        : [{ action: "remove", label: F("l5r4.ui.skillTask.removeFor", { name }), data: side }]
    )
  ];
}

/**
 * The card's stage: closed, complete, all rolled, or the kind with the TN of each roll.
 * @param {object} state
 * @param {number[]} waiting - The participants who may roll now
 * @returns {string}
 */
function formatTaskStage(state, waiting) {
  if (state.closed) {
    return T("l5r4.ui.skillTask.closed");
  }
  if (state.cumulative && getTaskRemaining(state) <= 0) {
    return T("l5r4.ui.skillTask.complete");
  }
  if (!waiting.length) {
    return T("l5r4.ui.skillTask.allRolled");
  }
  const kind = formatTaskKind(state);
  return state.tn ? F("l5r4.ui.skillTask.stageTn", { kind, tn: state.tn }) : kind;
}

/**
 * The task's kind in words: Cooperative, Cumulative, or both.
 * @param {object} state
 * @returns {string}
 */
function formatTaskKind(state) {
  const cooperative = T(`l5r4.ui.skillTask.kind.${state.cooperative}`);
  if (!state.cumulative) {
    return cooperative;
  }
  return state.cooperative === "none"
    ? T("l5r4.ui.skillTask.option.cumulative")
    : F("l5r4.ui.skillTask.stageCumulative", { kind: cooperative });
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
 * What a Cumulative task still needs, with the GM's change to it when there is one. None for a single round of rolls.
 * game-rules/30_skill_rolls_expanded.md, p.81
 * @param {object} state
 * @returns {string[]} The line, or none
 */
function formatRemainingLine(state) {
  if (!state.cumulative) {
    return [];
  }
  const { tn, adjust } = state.cumulative;
  const remaining = Math.max(0, getTaskRemaining(state));
  return [
    adjust
      ? F("l5r4.ui.skillTask.remainingAdjusted", {
          remaining,
          total: tn,
          adjust: adjust > 0 ? `+${adjust}` : String(adjust)
        })
      : F("l5r4.ui.skillTask.remaining", { remaining, total: tn })
  ];
}

/**
 * A roll's line: its total, and whether it counted against a Cumulative task or met the TN of a single round.
 * @param {string} name
 * @param {{total: number, success: boolean|null, counts: boolean}} result
 * @param {object} state
 * @returns {string}
 */
function formatTaskResult(name, { total, success, counts }, state) {
  if (state.cumulative) {
    const key = counts ? "l5r4.ui.skillTask.resultCounts" : "l5r4.ui.skillTask.resultShort";
    return F(key, { name, total });
  }
  if (success === null) {
    return F("l5r4.ui.skillTask.result", { name, total });
  }
  const key = success ? "l5r4.ui.skillTask.resultSuccess" : "l5r4.ui.skillTask.resultFailure";
  return F(key, { name, total });
}
