/**
 * @module documents/summary
 * @description The localized rule lines and book citation of an item's or creature's `system` (roadmap/STAGE-15),
 * for its sheet, its chat card, and the compendium browser.
 */

import { applyChoices, formatOpenChoices } from "../utils/choices.js";
import { F, formatPhrase } from "../utils/localization.js";
import { buildRulesSummary } from "../utils/rule-summary.js";
import { buildSourceCitation } from "../utils/source-citation.js";
import { createRule } from "../data/rules/rule-models.js";

/**
 * What a document's rules do, one line each, and the book and page it cites. The lines describe the rules the engine
 * applies: the choices made filled in and each rule as its model reads it, defaults included (#199); a choice not yet
 * made is named by its prompt (#258).
 * @param {{rules?: object[], source?: {book: string, page: number}}} system
 * @returns {{lines: string[], citation: string|null}}
 */
export function summaryOf(system) {
  const citation = buildSourceCitation(system?.source);
  const stored = Array.isArray(system?.rules) ? system.rules : [];
  const rules = applyChoices(stored).map(toModelRule);
  const formatChoice = prompt => F("l5r4.ui.ruleSummary.openChoice", { prompt });
  return {
    lines: buildRulesSummary(rules, { itemName: itemNameOf })
      .map(formatPhrase)
      .map(line => formatOpenChoices(line, stored, formatChoice)),
    citation: citation ? formatPhrase(citation) : null
  };
}

/**
 * A stored rule as its model reads it, every default filled. `system.rules` is user-authored, so a rule its model
 * refuses is summarized as written; the rules editor says what is wrong with it.
 * @param {object} rule - An entry of `system.rules`
 * @returns {object}
 */
function toModelRule(rule) {
  try {
    return createRule(rule).toObject();
  } catch {
    return rule;
  }
}

/**
 * The name of the item a GrantItem rule's uuid names, or the uuid when it is not loaded.
 * @param {string} uuid
 * @returns {string}
 */
function itemNameOf(uuid) {
  return fromUuidSync(uuid, { strict: false })?.name ?? uuid;
}
