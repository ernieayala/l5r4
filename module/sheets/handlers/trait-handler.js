/**
 * @module sheets/handlers/trait-handler
 * @description Trait and Void Ring rank adjustments and Trait rolls on actor sheets. A Shift+Click on a Trait's rank
 * moves it by one, clamped to 0-10; a plain click rolls the Trait through RollHandler. The increase and decrease
 * buttons adjust without Shift. Traits rank 1-10, a human starts at 2, and a rank costs 4 × the new rank in XP. A
 * Shift+Click on the Void Ring moves its rank by one, within 0-10; both sheets adjust it here.
 */

import { SYS_ID } from "../../config/constants.js";
import { MAX_RANK } from "../../config/game-mechanics.js";
import { F, T } from "../../utils/localization.js";
import { getStepped } from "../../utils/type-coercion.js";
import { RollHandler } from "./roll-handler.js";

/**
 * Trait rank adjustments and Trait rolls for actor sheets.
 */
export class TraitHandler {
  /**
   * Handles trait rank click - rolls trait or adjusts rank based on Shift key.
   *
   * **Without Shift Key:**
   * Performs a trait roll (XkX where X = trait rank) via RollHandler.rollClickedTrait().
   * A click on the trait rank rolls the trait.
   *
   * **With Shift Key:**
   * Increments or decrements the specified trait rank, clamping to valid
   * range (0-10). Shift key acts as a safety mechanism against accidental adjustments.
   *
   * **Game Rules:**
   * Traits have ranks from 1-10. Normal humans start at rank 2.
   * Advancement cost = 4 × new rank XP (e.g., 2→3 costs 12 XP).
   *
   * **Safety Mechanism:**
   * Rank adjustment only executes if Shift key is held. Works in conjunction with
   * KeyboardBehaviorMixin which provides visual cursor feedback.
   *
   * @param {object} context - Handler context from sheet
   * @param {L5R4Actor} context.actor - The actor document
   * @param {HTMLElement} context.element - The sheet's root element
   * @param {string} context.sheetClassName - Class name for logging
   * @param {Event} event - DOM event (shiftKey determines roll vs adjust behavior)
   * @param {HTMLElement} element - Element with data-trait attribute
   * @param {number} delta - Direction to adjust (+1 to increase, -1 to decrease)
   * @returns {Promise<void>}
   */
  // eslint-disable-next-line max-params -- the sheet handler shape (context, event, element, delta) the sheet's _onAction switch passes (functions.md)
  static async updateTraitRank(context, event, element, delta) {
    event?.preventDefault?.();

    const { actor, sheetClassName } = context;
    const key = String(element?.dataset?.trait || "").toLowerCase();

    if (!key) {
      return;
    }

    if (!event?.shiftKey) {
      return onPlainTraitClick(context, event, element, delta);
    }

    // The stored Trait, not the prepared one, so a TraitAdjust rule or an Active Effect on it is never written into
    // storage (#196); 0-10, 0 allowed for flexibility
    // game-rules/25_rings_and_traits.md, p.76
    const cur = actor._source.system.traits[key];
    const next = getStepped(cur, delta > 0 ? 1 : -1, { min: 0, max: MAX_RANK });

    // At its bound: say so, rather than a click that does nothing (#142)
    if (next === cur) {
      warnAtLimit(T(`l5r4.ui.mechanics.traits.${key}`), delta);
      return;
    }

    try {
      await actor.update({ [`system.traits.${key}`]: next }, { diff: true });
    } catch (err) {
      console.warn(`${SYS_ID} ${sheetClassName}: failed to update trait`, {
        err,
        key,
        cur,
        next
      });
    }
  }

  /**
   * Increases a trait value by 1 without requiring Shift key.
   *
   * Provides direct trait increment functionality for trait-increase buttons.
   * Unlike updateTraitRank(), this does NOT require Shift key to be pressed.
   *
   * **User Interaction:**
   * - Click trait-increase button (up chevron): Increases trait by 1
   * - No Shift key required (direct action)
   *
   * **Implementation:**
   * Creates a modified event with shiftKey=true to bypass the shift check in
   * updateTraitRank(), then delegates to updateTraitRank() with delta=+1.
   *
   * @param {object} context - Handler context from sheet
   * @param {Event} event - DOM event from button click
   * @param {HTMLElement} element - Element with data-trait attribute
   * @returns {Promise<void>}
   */
  static async updateTraitRankUp(context, event, element) {
    event?.preventDefault?.();
    event?.stopPropagation?.();

    // Create modified event that appears to have shift key pressed
    const modifiedEvent = event ? { ...event, shiftKey: true } : { shiftKey: true };
    return this.updateTraitRank(context, modifiedEvent, element, +1);
  }

  /**
   * Decreases a trait value by 1 without requiring Shift key.
   *
   * Provides direct trait decrement functionality for trait-decrease buttons.
   * Unlike updateTraitRank(), this does NOT require Shift key to be pressed.
   *
   * **User Interaction:**
   * - Click trait-decrease button (down chevron): Decreases trait by 1
   * - No Shift key required (direct action)
   *
   * **Implementation:**
   * Creates a modified event with shiftKey=true to bypass the shift check in
   * updateTraitRank(), then delegates to updateTraitRank() with delta=-1.
   *
   * @param {object} context - Handler context from sheet
   * @param {Event} event - DOM event from button click
   * @param {HTMLElement} element - Element with data-trait attribute
   * @returns {Promise<void>}
   */
  static async updateTraitRankDown(context, event, element) {
    event?.preventDefault?.();
    event?.stopPropagation?.();

    // Create modified event that appears to have shift key pressed
    const modifiedEvent = event ? { ...event, shiftKey: true } : { shiftKey: true };
    return this.updateTraitRank(context, modifiedEvent, element, -1);
  }

  /**
   * Adjusts the Void Ring rank.
   *
   * **Game Rules Context:**
   * Per core rules, Void Ring is unique:
   * - No associated Traits (unlike other Rings)
   * - Produces Void Points equal to rank (used to enhance rolls +1k1)
   * - Valid range: 0-10, the top of every Ring and Trait
   *
   * **User Interaction:**
   * Requires Shift+Click to prevent accidental adjustments (safety mechanism).
   * Delta parameter determines direction: positive = increase, negative = decrease.
   *
   * **Implementation Notes:**
   * Reads the stored rank. Uses diff:true option for efficient Foundry update.
   *
   * @param {object} context - Sheet render context with actor reference
   * @param {Event} event - DOM event (must have shiftKey = true)
   * @param {HTMLElement} element - Target element from event delegation
   * @param {number} delta - Direction of adjustment (+1 or -1)
   * @returns {Promise<void>}
   */
  // eslint-disable-next-line max-params -- the sheet handler shape (context, event, element, delta) the sheet's _onAction switch passes (functions.md)
  static async updateVoidRing(context, event, element, delta) {
    event?.preventDefault?.();

    // Safety: require Shift key to prevent accidental adjustment; a plain click says how (#142)
    if (!event?.shiftKey) {
      ui.notifications?.info(
        F("l5r4.ui.notifications.shiftToChange", { name: T("l5r4.ui.mechanics.rings.void") })
      );
      return;
    }

    // The stored rank, 0 to 10, the top of every Ring (#196)
    // game-rules/25_rings_and_traits.md, p.76
    const cur = context.actor._source.system.rings.void.rank;
    const next = getStepped(cur, delta > 0 ? 1 : -1, { min: 0, max: MAX_RANK });
    if (next === cur) {
      warnAtLimit(T("l5r4.ui.mechanics.rings.void"), delta);
      return;
    }

    try {
      await context.actor.update({ "system.rings.void.rank": next }, { diff: true });
    } catch (err) {
      console.warn(`${SYS_ID} TraitHandler: failed to update void ring rank`, { err });
    }
  }
}

/**
 * Tell the user a sheet control is already at its bound, so a click that changes nothing says why (#142).
 * @param {string} name - What the control changes, localized: "Agility", "Void Points"
 * @param {number} delta - The step asked for: positive at the highest, else the lowest
 */
export function warnAtLimit(name, delta) {
  ui.notifications?.warn(
    F(`l5r4.ui.notifications.atLimit.${delta > 0 ? "highest" : "lowest"}`, { name })
  );
}

/**
 * A click on a Trait's rank without Shift: a click rolls the Trait; a right-click lowers nothing and says Shift does,
 * as the hint reads (#201).
 * @param {object} context - Handler context from the sheet
 * @param {Event} event - The click or right-click
 * @param {HTMLElement} element - The Trait's rank, with data-trait
 * @param {number} delta - +1 for a click, -1 for a right-click
 * @returns {Promise<unknown>|void}
 */
// eslint-disable-next-line max-params -- the sheet handler shape (context, event, element, delta) updateTraitRank receives (functions.md)
export function onPlainTraitClick(context, event, element, delta) {
  if (delta > 0) {
    return RollHandler.rollClickedTrait(context, event, element);
  }
  const name = T(`l5r4.ui.mechanics.traits.${element.dataset.trait.toLowerCase()}`);
  ui.notifications?.info(F("l5r4.ui.notifications.shiftToChange", { name }));
}
