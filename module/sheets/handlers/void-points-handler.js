/**
 * @module sheets/handlers/void-points-handler
 * @description Adjusts a character's current Void Points from the sheet's void dots; every open sheet of the actor
 * redraws from the update. A character has Void Points equal to the Void Ring rank, spent to improve rolls and
 * regained with rest.
 */

import { SYS_ID } from "../../config/constants.js";
import { MAX_RANK } from "../../config/game-mechanics.js";
import { T } from "../../utils/localization.js";
import { getStepped } from "../../utils/type-coercion.js";
import { warnAtLimit } from "./trait-handler.js";

/**
 * Handles Void Point adjustments from the sheet's void dots. Void Points are stored in the actor's system data at
 * `system.rings.void.value` and are kept between 0 and 10.
 *
 * @class VoidPointsHandler
 */
export class VoidPointsHandler {
  /**
   * Adjusts an actor's Void Points by the specified delta amount.
   *
   * Increments or decrements the actor's current Void Points, kept between 0 (spent all points) and 10, a Void
   * Ring of 10's. Updates the actor document via Foundry's Actor#update API, which redraws its open sheets.
   *
   * Game Rules: Characters have Void Points equal to their Void Ring. Void Points refresh daily after rest.
   *
   * @param {object} context - Sheet context containing the actor
   * @param {L5R4Actor} context.actor - The actor document to update
   * @param {Event} [event] - Optional DOM event to prevent default behavior
   * @param {number} delta - Amount to adjust (+1 to spend, -1 to regain)
   * @returns {Promise<void>}
   */
  static async updateVoidPoints(context, event, delta) {
    event?.preventDefault?.();

    // The stored value, not the prepared one, so an Active Effect on Void Points is never written into
    // storage (B6)
    const cur = context.actor._source.system.rings.void.value;
    // As many as a Void Ring of 10 gives, and +1 never lowers a count above that (#196)
    // game-rules/25_rings_and_traits.md, p.78
    const next = getStepped(cur, delta, { min: 0, max: MAX_RANK });
    if (next === cur) {
      warnAtLimit(T("l5r4.ui.mechanics.rings.voidPoints"), delta);
      return;
    }

    try {
      // A normal update, so every client's open sheet of the actor redraws, not only this one (#243)
      await context.actor.update({ "system.rings.void.value": next });
    } catch (err) {
      console.warn(`${SYS_ID} VoidPointsHandler: failed to update void points`, { err });
    }
  }
}
