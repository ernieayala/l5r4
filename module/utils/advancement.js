/**
 * @module utils/advancement
 * @description Utilities for L5R4 character advancement calculations.
 *
 * Handles conversion between rank-points representation and decimal values.
 * Honor, Glory, Status, and Taint are a Rank plus ten Points to the Rank; Status goes below zero.
 * This module converts between that representation and decimal values for calculations.
 *
 * Example: Rank 3, 5 points = 3.5 in decimal form; rank -1, points -1 = -1.1
 */

import { getClamped, toNumber } from "./type-coercion.js";

/**
 * Converts rank-points object to decimal value.
 * Rank 3 with 5 points is 3.5; rank 5 with 0 points is 5.
 * @param {object} rp - Rank-points object
 * @param {number} rp.rank - The rank value (0-10)
 * @param {number} rp.points - The points value (0-9)
 * @returns {number} Decimal representation (e.g., rank 3 + 5 points = 3.5)
 */
export function toDecimalRank(rp) {
  const r = toNumber(rp?.rank, 0);
  const p = toNumber(rp?.points, 0);
  return r + p / 10;
}

/**
 * Converts decimal value to rank-points object. The value is counted in whole points (tenths), so no fraction drifts;
 * the rank rounds toward zero and the points carry the value's sign, so rank + points / 10 is the value below zero as
 * above it: Status reaches -10 (#195).
 * 3.5 gives `{ rank: 3, points: 5, value: 3.5 }`; -0.9 gives `{ rank: 0, points: -9, value: -0.9 }`; -1.1 gives
 * `{ rank: -1, points: -1, value: -1.1 }`; 10.5 with a maximum of 10 gives `{ rank: 10, points: 0, value: 10 }`.
 * game-rules/43_honor.md, p.90
 * game-rules/45_status.md, p.95
 * @param {number} value - Decimal value to convert
 * @param {number} [minRank=0] - Minimum allowed rank
 * @param {number} [maxRank=10] - Maximum allowed rank
 * @returns {{rank: number, points: number, value: number}} The rank, the points (-9 to 9, the value's sign), and
 *   the normalized decimal value
 */
export function toRankPoints(value, minRank = 0, maxRank = 10) {
  const min = toNumber(minRank, 0);
  const max = toNumber(maxRank, 10);
  const tenths = Math.round(getClamped(toNumber(value, 0), min, max) * 10);
  // `|| 0` turns the -0 that truncating a value above -1 gives into 0
  const rank = Math.trunc(tenths / 10) || 0;
  return { rank, points: tenths - rank * 10, value: tenths / 10 };
}

/**
 * Applies a delta to rank-points and returns normalized result.
 * Rank 3 with 5 points plus 0.3 gives `{ rank: 3, points: 8, value: 3.8 }`; rank 9 with 8 points plus 0.5,
 * capped at 10, gives `{ rank: 10, points: 0, value: 10 }`.
 * @param {object} rp - Current rank-points object
 * @param {number} rp.rank - Current rank value
 * @param {number} rp.points - Current points value
 * @param {number} delta - Amount to add (positive) or subtract (negative)
 * @param {object} [range]
 * @param {number} [range.minRank=0] - Minimum allowed rank
 * @param {number} [range.maxRank=10] - Maximum allowed rank
 * @returns {{rank: number, points: number, value: number}} The new rank, points, and decimal value
 */
export function applyRankPointsDelta(rp, delta, { minRank = 0, maxRank = 10 } = {}) {
  const now = toDecimalRank(rp);
  const next = now + toNumber(delta, 0);
  return toRankPoints(next, minRank, maxRank);
}
