/**
 * @module utils/skill-task
 * @description The arithmetic of a Cooperative Skill Roll. In the single-roller kind, one participant rolls and adds
 * the other participants' Skill Ranks to the total. In the everyone-rolls kind, each participant rolls, and one whose Rank
 * is below the highest adds the highest Rank; everyone at the highest Rank, one or tied, rolls without it (Ernie's
 * ruling, #276).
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
