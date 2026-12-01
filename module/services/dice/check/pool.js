/**
 * @module services/dice/check/pool
 * @description The pool one check rolls with its terms, and that pool as the check dialog's Pool line shows it. The
 * roll (roll-check.js) and the dialog's Pool line (dialog.js, terms.js) both build it here, so they never differ (#236).
 * game-rules/26_special_dice_rules.md, p.77
 */

import { SYS_ID } from "../../../config/constants.js";
import { buildPool } from "../../../utils/check.js";
import { formatModifier } from "./card.js";

/**
 * The pool a check rolls with its terms: the base pool, the applied modifiers, the Void Point, Unskilled dice, the
 * explosion, re-rolled 1s, Keep only, and the world's Little Truths exception, with the Ten Dice Rule last.
 * game-rules/26_special_dice_rules.md, p.77
 * game-rules/74_weapons.md, p.202
 * @param {object} check - From buildCheck (terms.js)
 * @param {{applied: object[], voidPoint: boolean, rolledUnskilled: boolean, emphasis: string|null,
 *   keepOverride: number|null}} terms - The chosen and prepared terms
 * @returns {import("../../../utils/check.js").CheckPool}
 */
export function buildCheckPool(check, terms) {
  const { request, ctx, basePool } = check;
  return buildPool({
    ...basePool,
    modifiers: terms.applied,
    voidPoint: terms.voidPoint,
    unskilled: terms.rolledUnskilled,
    // A weapon whose dice never explode stays so; otherwise the lowest threshold wins
    explode: request.explode === null ? null : Math.min(request.explode ?? 10, ctx.explode ?? 10),
    rerollOnes: Boolean(terms.emphasis) || ctx.rerollOnes,
    keepOverride: terms.keepOverride,
    littleTruths: game.settings.get(SYS_ID, "LtException")
  });
}

/**
 * A pool as the dialog's Pool line shows it: "7k3", "10k10+4".
 * @param {{roll: number, keep: number, bonus: number}} pool
 * @returns {string}
 */
export function formatCheckPool(pool) {
  return `${pool.roll}k${pool.keep}${pool.bonus ? formatModifier({ total: pool.bonus }) : ""}`;
}
