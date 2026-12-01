/**
 * @module setup/migrations/actors/rank-points
 * @description Stores each rank track below zero in the form toRankPoints now gives (#195).
 */

import { RANK_TRACK_RANGE } from "../../../config/game-mechanics.js";
import { toDecimalRank, toRankPoints } from "../../../utils/advancement.js";

/**
 * A track below zero was stored with its rank rounded down and its points counted up from it: Status -0.1 as rank -1,
 * points 9. Its value read right, but the rank, which the `status-rank` roll option reads, was one step low. Each
 * track is stored again as its value, the rank rounded toward zero and the points carrying the sign (rank 0, points
 * -1); a track already in that form is left alone.
 * game-rules/45_status.md, p.95
 * @param {Actor} actor - An actor; only a PC has rank tracks
 * @returns {Promise<void>}
 */
export async function migrateRankPoints(actor) {
  if (actor.type !== "pc") {
    return;
  }
  const changes = {};
  for (const [key, [minRank, maxRank]] of Object.entries(RANK_TRACK_RANGE)) {
    const stored = actor._source.system[key];
    const next = toRankPoints(toDecimalRank(stored), minRank, maxRank);
    if (next.rank !== stored.rank || next.points !== stored.points) {
      changes[`system.${key}`] = { rank: next.rank, points: next.points };
    }
  }
  if (Object.keys(changes).length) {
    await actor.update(changes, { render: false });
  }
}
