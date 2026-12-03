/**
 * @module utils/skill-task
 * @description The arithmetic of Cooperative and Cumulative Skill Rolls. In the single-roller kind, one participant
 * rolls and adds the other participants' Skill Ranks to the total. In the everyone-rolls kind, each participant rolls,
 * and one whose Rank is below the highest adds the highest Rank; everyone at the highest Rank, one or tied, rolls
 * without it (Ernie's ruling, #276). A Cumulative roll meets a large TN over several rolls, each roll that counts
 * coming off what remains (#277).
 * game-rules/30_skill_rolls_expanded.md, p.81
 */

/** The kinds of Cooperative Skill Roll: none, a single roller helped by the others' Ranks, or everyone rolling. */
export const COOPERATIVE_KINDS = Object.freeze(["none", "single", "all"]);

/**
 * What a participant's roll adds from the others in a Cooperative Skill Roll.
 * game-rules/30_skill_rolls_expanded.md, p.81
 * @param {object} task
 * @param {"none"|"single"|"all"} task.cooperative - The kind
 * @param {number[]} task.ranks - Each participant's Rank in the Skill, 0 without it
 * @param {number} task.roller - The single roller's index, for that kind
 * @param {number} side - The participant rolling, by index
 * @returns {number} The bonus to the roll's total, 0 for none
 */
export function getCooperativeBonus({ cooperative, ranks, roller }, side) {
  if (cooperative === "single") {
    return side === roller ? ranks.reduce((sum, rank, i) => (i === side ? sum : sum + rank), 0) : 0;
  }
  if (cooperative === "all") {
    const highest = Math.max(...ranks);
    return ranks[side] < highest ? highest : 0;
  }
  return 0;
}

/**
 * What a Cumulative Skill Roll still needs: its total TN, with the GM's changes, less each roll that counted. A roll
 * counts when it meets its TN, the minimum the GM set for each roll; with none set, every roll counts (Ernie's ruling,
 * #277). At 0 or less the task is done.
 * game-rules/30_skill_rolls_expanded.md, p.81
 * @param {object} task
 * @param {{tn: number, adjust: number}} task.cumulative - The total TN and the GM's changes to what remains
 * @param {{total: number, counts: boolean}[]} task.results - The rolls made
 * @returns {number}
 */
export function getTaskRemaining({ cumulative, results }) {
  const counted = results.filter(result => result.counts);
  return cumulative.tn + cumulative.adjust - counted.reduce((sum, result) => sum + result.total, 0);
}

/**
 * Whether a roll counts against a Cumulative Skill Roll: it met its TN, or it had none.
 * game-rules/30_skill_rolls_expanded.md, p.81
 * @param {boolean|null} success - The roll's outcome against its TN; null with no TN
 * @returns {boolean}
 */
export function isCountedRoll(success) {
  return success !== false;
}

/**
 * The participants who may roll on a task now: its rollers the GM has not removed. In a Cumulative task they roll
 * again and again until nothing remains; otherwise each rolls once. None once the GM closes the task.
 * game-rules/30_skill_rolls_expanded.md, p.81
 * @param {object} state - The task's state
 * @param {"none"|"single"|"all"} state.cooperative - The kind of Cooperative roll
 * @param {number} state.roller - The single roller's index, for that kind
 * @param {string[]} state.participants - The participants
 * @param {number[]} state.removed - The participants the GM removed, by index
 * @param {{side: number, total: number, counts: boolean}[]} state.results - The rolls made
 * @param {{tn: number, adjust: number}|null} state.cumulative - The Cumulative TN, or null for a single round of rolls
 * @param {boolean} state.closed - The GM closed the task
 * @returns {number[]} Their indexes
 */
export function getWaitingSides(state) {
  if (state.closed || (state.cumulative && getTaskRemaining(state) <= 0)) {
    return [];
  }
  const removed = new Set(state.removed);
  const rolled = new Set(state.results.map(result => result.side));
  return getTaskRollers({ ...state, count: state.participants.length }).filter(
    side => !removed.has(side) && (state.cumulative || !rolled.has(side))
  );
}

/**
 * The participants who roll in a Cooperative Skill Roll: the single roller, or everyone.
 * game-rules/30_skill_rolls_expanded.md, p.81
 * @param {object} task
 * @param {"none"|"single"|"all"} task.cooperative - The kind
 * @param {number} task.count - How many participants there are
 * @param {number} task.roller - The single roller's index, for that kind
 * @returns {number[]} Their indexes
 */
export function getTaskRollers({ cooperative, count, roller }) {
  return cooperative === "single" ? [roller] : Array.from({ length: count }, (_, i) => i);
}
