/**
 * @module setup/migrations/actors/npc-wound-count
 * @description Keeps the Wound Ranks an NPC shows when its count of Wound Ranks came to include Out: on the NPC, and
 * on an unlinked token that set its own count.
 */

import { getTokenOverrides } from "./unlinked-tokens.js";

/**
 * At schema 1 a count of 1 gave Healthy and Out and a count of 2 gave Healthy, Nicked, and Out; the count now
 * includes Out (Ernie's ruling, #155), so a stored 1 becomes 2 and a stored 2 becomes 3, and the NPC shows the same
 * ranks. Not safe to run twice: a count of 2 the conversion gave would become 3.
 * @param {number} count - A schema 1 count of Wound Ranks
 * @returns {number} The same Wound Ranks as a count that includes Out
 */
export function toCountWithOut(count) {
  return count === 1 || count === 2 ? count + 1 : count;
}

/**
 * Convert an NPC's stored count of Wound Ranks (toCountWithOut). It runs once per NPC, when the NPC first reaches
 * schema 2 (#181).
 * @param {Actor} actor - An actor; a PC is left alone
 * @returns {Promise<void>}
 */
export async function migrateNpcWoundCount(actor) {
  if (actor.type !== "npc") {
    return;
  }
  const count = actor._source.system.nrWoundLvls;
  if (toCountWithOut(count) !== count) {
    await actor.update({ "system.nrWoundLvls": toCountWithOut(count) }, { render: false });
  }
}

/**
 * Convert the count of Wound Ranks an unlinked NPC token set on its own sheet (#234). Only a count the token holds
 * is read: one it inherits from its actor was converted there.
 * @param {TokenDocument} token - An unlinked token
 * @returns {Promise<void>}
 */
export async function migrateTokenWoundCount(token) {
  const count = getTokenOverrides(token).nrWoundLvls;
  if (token.actor.type === "npc" && Number.isInteger(count) && toCountWithOut(count) !== count) {
    await token.actor.update({ "system.nrWoundLvls": toCountWithOut(count) }, { render: false });
  }
}
