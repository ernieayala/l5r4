/**
 * @module setup/migrations/actors/rank-points
 * @description Stores each rank track below zero in the form toRankPoints now gives (#195): on a PC, and on an
 * unlinked token that set its own track.
 */

import { RANK_TRACK_RANGE } from "../../../config/game-mechanics.js";
import { toDecimalRank, toRankPoints } from "../../../utils/advancement.js";
import { getTokenOverrides } from "./unlinked-tokens.js";

/**
 * Store a PC's rank tracks in the current form (buildRankTrackChanges).
 * @param {Actor} actor - An actor; only a PC has rank tracks
 * @returns {Promise<void>}
 */
export async function migrateRankPoints(actor) {
  if (actor.type !== "pc") {
    return;
  }
  const changes = buildRankTrackChanges(actor._source.system);
  if (Object.keys(changes).length) {
    await actor.update(changes, { render: false });
  }
}

/**
 * Store the rank tracks an unlinked PC token set on its own sheet in the current form (#234). Only tracks the token
 * holds are read: one it inherits from its actor was converted there.
 * @param {TokenDocument} token - An unlinked token
 * @returns {Promise<void>}
 */
export async function migrateTokenRankPoints(token) {
  if (token.actor.type !== "pc") {
    return;
  }
  const changes = buildRankTrackChanges(getTokenOverrides(token));
  if (Object.keys(changes).length) {
    await token.actor.update(changes, { render: false });
  }
}

/**
 * A track below zero was stored with its rank rounded down and its points counted up from it: Status -0.1 as rank -1,
 * points 9. Its value read right, but the rank, which the `status-rank` roll option reads, was one step low. Each
 * track is stored again as its value, the rank rounded toward zero and the points carrying the sign (rank 0, points
 * -1); a track already in that form is left alone.
 * game-rules/45_status.md, p.95
 * @param {object} system - System data holding rank tracks; only the tracks it holds are read
 * @returns {object} The update for each track that changes, by `system.<key>`
 */
function buildRankTrackChanges(system) {
  const changes = {};
  for (const [key, [minRank, maxRank]] of Object.entries(RANK_TRACK_RANGE)) {
    const stored = system[key];
    if (!stored) {
      continue;
    }
    const next = toRankPoints(toDecimalRank(stored), minRank, maxRank);
    if (next.rank !== stored.rank || next.points !== stored.points) {
      changes[`system.${key}`] = { rank: next.rank, points: next.points };
    }
  }
  return changes;
}
