/**
 * @module utils/rule-phrases
 * @description The phrases rule summaries are built from (module/utils/rule-summary.js): the names of Traits, Rings,
 * Skills, and statuses, and a rule's predicate in words, so a card or sheet never shows a rule's raw JSON.
 *
 * A phrase is a localization key and its data; a data value may itself be a phrase, which the caller localizes first
 * (module/utils/localization.js, formatPhrase). Nothing here reads Foundry globals.
 */

import { WOUND_LEVEL_ORDER } from "../config/game-mechanics.js";
import { STATUS_EFFECTS } from "../config/status-effects.js";

/** Trait keys, each named by `l5r4.ui.mechanics.traits.<key>`. */
const TRAITS = Object.freeze(new Set(["sta", "wil", "str", "per", "ref", "awa", "agi", "int"]));

/** Ring keys, each named by `l5r4.ui.mechanics.rings.<key>`. */
const RINGS = Object.freeze(new Set(["air", "earth", "fire", "water", "void"]));

/** The ranks a predicate option names by its prefix, each with the key of its name (ACTIVE_EFFECTS.md, Predicates). */
const RANK_NAMES = Object.freeze({
  insight: "l5r4.ui.common.insightRank",
  "school-rank": "l5r4.ui.check.schoolRank",
  "honor-rank": "l5r4.character.ranks.honorRank",
  "glory-rank": "l5r4.character.ranks.gloryRank",
  "status-rank": "l5r4.character.ranks.statusRank",
  "taint-rank": "l5r4.character.ranks.taintRank"
});

/** The roll kinds a `check:` option names that a selector phrase also names. */
const CHECK_KINDS = Object.freeze(
  new Set(["skill", "trait", "ring", "spell", "maho", "attack", "damage", "initiative", "roll"])
);

/** The comparison operators of a predicate term (module/utils/predicate.js). */
const COMPARISONS = Object.freeze(["gte", "gt", "lte", "lt", "eq"]);

/**
 * Each option kind's phrase from the rest of the option, or undefined when the rest is not one the kind names.
 * @type {Readonly<Record<string, function(string): ({key: string, data: object}|undefined)>>}
 */
const OPTION_PHRASES = Object.freeze({
  status: rest => (rest ? buildConditionPhrase(rest) : undefined),
  wound: rest =>
    WOUND_LEVEL_ORDER.includes(rest)
      ? buildPhrase(`l5r4.ui.ruleSummary.predicate.wound`, {
          rank: buildPhrase(`l5r4.ui.mechanics.wounds.${rest}`)
        })
      : undefined,
  armor: rest =>
    rest === "worn" ? buildPhrase(`l5r4.ui.ruleSummary.predicate.armorWorn`) : undefined,
  target: rest => {
    if (!rest) {
      return buildPhrase(`l5r4.ui.ruleSummary.predicate.target`);
    }
    const [, status] = rest.match(/^status:(.+)$/) ?? [];
    return status
      ? buildPhrase(`l5r4.ui.ruleSummary.predicate.targetStatus`, {
          status: buildConditionPhrase(status)
        })
      : undefined;
  },
  check: rest =>
    CHECK_KINDS.has(rest)
      ? buildPhrase(`l5r4.ui.ruleSummary.predicate.check`, {
          rolls: buildPhrase(`l5r4.ui.ruleSummary.selector.${rest}`)
        })
      : undefined,
  weapon: rest => {
    const [field, value] = rest.split(/:(.*)/s);
    if (!value) {
      return undefined;
    }
    const key = field === "name" ? "weaponName" : "weapon";
    return buildPhrase(`l5r4.ui.ruleSummary.predicate.${key}`, { name: formatTitleCase(value) });
  },
  duel: rest =>
    ["assessment", "focus", "strike"].includes(rest)
      ? buildPhrase(`l5r4.ui.ruleSummary.predicate.duel`, {
          stage: buildPhrase(`l5r4.ui.combat.duel.${rest}`)
        })
      : undefined,
  // A roll made from a Skill task card (module/services/skill-task.js, #276)
  task: rest =>
    ["cooperative", "cumulative"].includes(rest)
      ? buildPhrase(`l5r4.ui.ruleSummary.predicate.task`, {
          task: buildPhrase(`l5r4.ui.skillTask.option.${rest}`)
        })
      : undefined,
  clan: rest => buildPhrase(`l5r4.ui.ruleSummary.predicate.clan`, { name: formatTitleCase(rest) }),
  family: rest =>
    buildPhrase(`l5r4.ui.ruleSummary.predicate.family`, { name: formatTitleCase(rest) }),
  school: rest => buildTextPhrase(formatTitleCase(rest)),
  item: rest => {
    const [, name] = rest.split(/:(.*)/s);
    return name ? buildTextPhrase(formatTitleCase(name)) : undefined;
  }
});

/**
 * A phrase.
 * @param {string} key
 * @param {Record<string, string|number|object>} [data={}]
 * @returns {{key: string, data: object}}
 */
export function buildPhrase(key, data = {}) {
  return { key, data };
}

/**
 * The name of a Trait, a Ring, or a Skill as a phrase; a Skill name is the item's, as the selector writes it.
 * @param {string} kind - trait, ring, or skill
 * @param {string} value
 * @returns {{key: string, data: object}}
 */
export function buildNamePhrase(kind, value) {
  if (kind === "trait" && TRAITS.has(value)) {
    return buildPhrase(`l5r4.ui.mechanics.traits.${value}`);
  }
  if (kind === "ring" && RINGS.has(value)) {
    return buildPhrase(`l5r4.ui.mechanics.rings.${value}`);
  }
  return buildTextPhrase(formatTitleCase(value));
}

/**
 * Title Case for a lower-case Skill or tag name.
 * @param {string} text
 * @returns {string}
 */
export function formatTitleCase(text) {
  return String(text).replace(/(^|[\s:-])([a-z])/g, (_m, sep, ch) => sep + ch.toUpperCase());
}

/**
 * A status effect's name, as a phrase.
 * @param {string} id
 * @returns {{key: string, data: object}}
 */
export function buildConditionPhrase(id) {
  const status = STATUS_EFFECTS.find(s => s.id === id);
  return status ? buildPhrase(status.name) : buildTextPhrase(String(id));
}

/**
 * A predicate in words, every condition joined, as ACTIVE_EFFECTS.md (Predicates) lists them: `{ gte:
 * ["skill:kenjutsu", 3] }` reads "Kenjutsu 3 or higher" and "weapon:skill:kenjutsu" "with a Kenjutsu weapon". A
 * condition the summary cannot name stays as written; a predicate is stored item data, so any shape gives a phrase.
 * @param {Array<string|object>} predicate
 * @returns {{key: string, data: object}}
 */
export function buildPredicatePhrase(predicate) {
  return buildJoinedPhrase((Array.isArray(predicate) ? predicate : []).map(buildTermPhrase), "and");
}

/**
 * Plain text as a phrase.
 * @param {string} text
 * @returns {{key: string, data: object}}
 */
function buildTextPhrase(text) {
  return buildPhrase("l5r4.ui.ruleSummary.text", { text });
}

/**
 * Phrases joined two at a time, "and" as a list, "or" as alternatives; nothing for an empty list.
 * @param {Array<{key: string, data: object}>} phrases
 * @param {"and"|"or"} how
 * @returns {{key: string, data: object}}
 */
function buildJoinedPhrase(phrases, how) {
  if (!phrases.length) {
    return buildTextPhrase("");
  }
  return phrases.reduce((a, b) => buildPhrase(`l5r4.ui.ruleSummary.predicate.${how}`, { a, b }));
}

/**
 * One predicate term in words: an option, `not`, `or`, `and`, or a comparison.
 * @param {string|object} term
 * @returns {{key: string, data: object}}
 */
function buildTermPhrase(term) {
  if (typeof term === "string") {
    return buildOptionPhrase(term);
  }
  if (term && typeof term === "object") {
    if ("not" in term) {
      // A `not` around several conditions groups them, so it is read as one (#258)
      const grouped = ["or", "and"].some(key => Array.isArray(term.not?.[key]));
      return buildPhrase(
        grouped ? "l5r4.ui.ruleSummary.predicate.notGroup" : "l5r4.ui.ruleSummary.predicate.not",
        { term: buildTermPhrase(term.not) }
      );
    }
    const how = ["or", "and"].find(key => Array.isArray(term[key]));
    if (how) {
      return buildJoinedPhrase(term[how].map(buildTermPhrase), how);
    }
    const operator = COMPARISONS.find(key => Array.isArray(term[key]));
    if (operator) {
      const [prefix, value] = term[operator];
      return buildPhrase(`l5r4.ui.ruleSummary.predicate.${operator}`, {
        subject: buildSubjectPhrase(String(prefix)),
        value
      });
    }
  }
  return buildTextPhrase(JSON.stringify(term));
}

/**
 * What a ranked option names: a Trait, Ring, or Skill ("skill:kenjutsu"), or a rank ("insight").
 * @param {string} name - The option without its number
 * @returns {{key: string, data: object}}
 */
function buildSubjectPhrase(name) {
  const [kind, value] = name.split(/:(.*)/s);
  if (value && ["trait", "ring", "skill"].includes(kind)) {
    return buildNamePhrase(kind, value);
  }
  return RANK_NAMES[name] ? buildPhrase(RANK_NAMES[name]) : buildTextPhrase(name);
}

/**
 * One option in words, as ACTIVE_EFFECTS.md, Predicates lists them; any other option as written.
 * @param {string} option
 * @returns {{key: string, data: object}}
 */
function buildOptionPhrase(option) {
  const ranked = option.match(/^(.+):(-?\d+)$/);
  if (ranked && (RANK_NAMES[ranked[1]] || /^(trait|ring|skill):/.test(ranked[1]))) {
    return buildPhrase(`l5r4.ui.ruleSummary.predicate.eq`, {
      subject: buildSubjectPhrase(ranked[1]),
      value: Number(ranked[2])
    });
  }
  const [kind, rest = ""] = option.split(/:(.*)/s);
  const phrase = OPTION_PHRASES[kind]?.(rest);
  return phrase ?? buildTextPhrase(option);
}
