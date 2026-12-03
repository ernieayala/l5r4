/**
 * @module utils/kept-dice
 * @description Which dice of a Roll & Keep roll are kept. The player keeps any of the rolled dice; keeping the highest
 * is the usual choice, not a rule, and a player may keep lower dice on purpose (#275). An exploded die is one die
 * (L5R4Die, module/services/dice/roll-keep-die.js); a 1 an Emphasis re-rolled is replaced by its re-roll, so it is no
 * die to choose. The Ten Dice Rule still sets how many dice are kept; a choice only changes which.
 * game-rules/23_roll_and_keep.md, p.75
 * game-rules/26_special_dice_rules.md, p.77
 * game-rules/58_skills_overview.md, p.133
 */

/**
 * A die result as core's Die term stores it.
 * @typedef {object} DieResult
 * @property {number} result - The die's total, explosions included
 * @property {boolean} [active] - Counts toward the total
 * @property {boolean} [discarded] - Dropped by keeping
 * @property {boolean} [rerolled] - Replaced by a re-roll (an Emphasis's 1)
 */

/**
 * The dice a roller may choose among: every result that was not re-rolled, by its index in the term's results.
 * @param {DieResult[]} results
 * @returns {{index: number, result: number, kept: boolean}[]} Each die, with whether it is kept now
 */
export function getKeepableDice(results) {
  return results.flatMap((r, index) =>
    r.rerolled ? [] : [{ index, result: r.result, kept: Boolean(r.active) }]
  );
}

/**
 * Why a choice of kept dice cannot stand: it must name exactly as many dice as the roll keeps, each one a die the
 * roller may choose, none twice. Empty when it can.
 * @param {number[]} chosen - Indexes into the term's results
 * @param {DieResult[]} results
 * @returns {"" | "count" | "die"} The refusal: the wrong number of dice, or a die that cannot be kept
 */
export function getKeepChoiceRefusal(chosen, results) {
  const keepable = getKeepableDice(results);
  const indexes = new Set(keepable.map(die => die.index));
  if (new Set(chosen).size !== chosen.length || chosen.some(i => !indexes.has(i))) {
    return "die";
  }
  return chosen.length === keepable.filter(die => die.kept).length ? "" : "count";
}

/**
 * The term's results with the chosen dice kept and the other choosable dice dropped; a re-rolled 1 stays as it was.
 * @param {DieResult[]} results
 * @param {number[]} chosen - Indexes into the results, a choice getKeepChoiceRefusal accepts
 * @returns {DieResult[]} New result objects
 */
export function buildKeptResults(results, chosen) {
  const keep = new Set(chosen);
  return results.map((r, index) => {
    if (r.rerolled) {
      return { ...r };
    }
    const kept = keep.has(index);
    return { ...r, active: kept, discarded: !kept };
  });
}
