/**
 * @module services/dice-so-nice
 * @description What the optional Dice So Nice! module draws for a Roll & Keep roll. The module throws one 3D die per
 * result and turns it to the result's face, and throws again after a result marked exploded; an exploded L5R4Die holds
 * one total (a 10 then a 3 is 13), a face no d10 has.
 * game-rules/26_special_dice_rules.md, p.77
 */

import { buildFaceResults } from "../utils/die-faces.js";

/**
 * Give Dice So Nice! a copy of the roll with every face an exploded die rolled, before it throws the 3D dice. The
 * message's own roll keeps its totals. Handles the module's `diceSoNiceRollStart` hook, which draws whatever roll the
 * context holds afterwards.
 * @param {string|null} _messageId - The message that holds the roll, null for a roll shown without one
 * @param {{roll: Roll}} context - What the module is about to draw
 */
export function onDiceSoNiceRollStart(_messageId, context) {
  const { roll } = context;
  if (!roll.dice.some(die => die.results.some(result => result.rolled))) {
    return;
  }
  const shown = roll.constructor.fromJSON(JSON.stringify(roll));
  for (const die of shown.dice) {
    die.results = buildFaceResults(die.results);
  }
  // The module marks a hidden roll on the roll object itself, outside its data
  shown.ghost = roll.ghost;
  shown.secret = roll.secret;
  context.roll = shown;
}
