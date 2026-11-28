/**
 * @module data/rules/rule-models
 * @description One DataModel per rule key (module/config/rule-keys.js; roadmap/AUTOMATION.md §3). The
 * `RULE_MODELS` registry maps a key to its class. Values that take a number take a formula too.
 */

import {
  ACTION_TYPES,
  ADJUSTABLE_TRAITS,
  ARMOR_TN_MODES,
  ATTACK_RANGES,
  CHOICE_LIST_VALUES,
  CHOICE_LISTS,
  LEDGER_DIRECTIONS,
  LEDGER_TRACKS,
  MANEUVERS,
  RULE_KEYS,
  SAVE_EVENTS,
  SAVE_FAILURES
} from "../../config/rule-keys.js";
import { predicateField, selectorField, typeField, valueField } from "../fields.js";
import RuleData from "./rule-data.js";

/**
 * Roll options a TraitAdjust rule can never see: it runs at the end of the "initial" effect phase, before the Rings,
 * Traits with their changes, Insight, School Rank, and Wound Rank are worked out (#175).
 * @type {ReadonlyArray<string>}
 */
const TRAIT_ADJUST_UNSEEN_OPTIONS = Object.freeze([
  "ring:",
  "trait:",
  "insight:",
  "school-rank:",
  "wound:"
]);

/**
 * Formula paths a TraitAdjust value reads before they are worked out: the four Rings (`@rings.air`, `@air`) and
 * Insight. `@rings.void.rank` is stored, so it reads as it should (#175).
 */
const TRAIT_ADJUST_UNSEEN_PATHS = /@(rings\.)?(air|earth|fire|water)\b|@insight\b/;

/**
 * +XkY or +N on rolls matching `selector`. With `range`, only attacks of that range. An `optional` modifier is
 * offered unticked, for a bonus the roller places on one roll of their choice (Center Stance); with `consumes`,
 * rolling with it ticked ends the Active Effect that carries it.
 * game-rules/36_stances.md, p.84
 */
export class RollModifierRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { BooleanField } = getDataFields();
    return {
      ...super.defineSchema(),
      selector: selectorField(),
      roll: valueField(0),
      keep: valueField(0),
      total: valueField(0),
      type: typeField(),
      range: rangeField(),
      optional: new BooleanField({ initial: false }),
      consumes: new BooleanField({ initial: false })
    };
  }
}

/** A change to the TN of rolls matching `selector`. */
export class TNModifierRule extends RuleData {
  /** @override */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      selector: selectorField(),
      value: valueField(0),
      type: typeField()
    };
  }
}

/**
 * A change to Armor TN: added, a replacement base, or a replacement total (module/utils/effects.js,
 * getArmorTn). An added change with `range` counts only against attacks of that range.
 */
export class ArmorTNRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { StringField } = getDataFields();
    return {
      ...super.defineSchema(),
      value: valueField(0),
      type: typeField(),
      mode: new StringField({ required: true, initial: "add", choices: ARMOR_TN_MODES }),
      range: rangeField()
    };
  }
}

/**
 * Reduction added to the actor's. `except` lists damage sources it does not reduce, for a creature with less
 * Reduction against jade.
 * game-rules/99_creatures.md, p.318
 */
export class ReductionRule extends RuleData {
  /** @override */
  static defineSchema() {
    return { ...super.defineSchema(), value: valueField(0), except: tagsField() };
  }
}

/**
 * Damage sources: tags such as "jade", "crystal", "obsidian", "spell", "nemuranai" on the damage of rolls matching
 * `selector`, and Reduction those rolls ignore.
 * game-rules/99_creatures.md, p.319-320
 */
export class DamageSourceRule extends RuleData {
  /** @override */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      selector: new (getDataFields().StringField)({
        required: true,
        blank: false,
        initial: "damage"
      }),
      tags: tagsField(),
      ignoreReduction: valueField(0)
    };
  }
}

/**
 * Invulnerability: damage from a source not in `harmedBy` is one Wound. With `only`, the rule covers damage from
 * those sources alone (partial Invulnerability); a shorter `harmedBy` is Superior Invulnerability.
 * game-rules/99_creatures.md, p.319
 */
export class InvulnerabilityRule extends RuleData {
  /** @override */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      harmedBy: tagsField(["jade", "crystal", "obsidian", "spell", "nemuranai"]),
      only: tagsField()
    };
  }
}

/**
 * Spirit: damage from a source not in `harmedBy` is halved.
 * game-rules/99_creatures.md, p.320
 */
export class SpiritRule extends RuleData {
  /** @override */
  static defineSchema() {
    return { ...super.defineSchema(), harmedBy: tagsField(["jade", "crystal", "obsidian"]) };
  }
}

/**
 * Wounds added to each Wound Rank, and a change to every Wound Rank's TN penalty. The Wound Rank is found from these,
 * so a Wounds rule cannot test it (module/documents/actor/rules.js, #175).
 */
export class WoundsRule extends RuleData {
  /** @override */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      predicate: predicateField(["wound:"]),
      perRank: valueField(0),
      penalty: valueField(0)
    };
  }
}

/** Initiative rolled dice, kept dice, and flat bonus. */
export class InitiativeRule extends RuleData {
  /** @override */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      roll: valueField(0),
      keep: valueField(0),
      total: valueField(0)
    };
  }
}

/** Free Raises on rolls matching `selector`. */
export class FreeRaiseRule extends RuleData {
  /** @override */
  static defineSchema() {
    return { ...super.defineSchema(), selector: selectorField(), value: valueField(1) };
  }
}

/** Dice handling on rolls matching `selector`: the explode threshold, and re-rolling 1s. */
export class DiceRuleRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { BooleanField, NumberField } = getDataFields();
    return {
      ...super.defineSchema(),
      selector: selectorField(),
      // null leaves the threshold alone; dice explode on this face or higher.
      explode: new NumberField({
        required: true,
        nullable: true,
        initial: null,
        integer: true,
        min: 2,
        max: 10
      }),
      rerollOnes: new BooleanField({ initial: false })
    };
  }
}

/**
 * Use `with` instead of `replace` on rolls matching `selector`, as in "trait:agi" for "trait:ref". Both name a Trait:
 * the roll swaps only the Trait it rolls (module/services/dice/check/modifiers.js), so anything else is an error
 * rather than a choice that does nothing (#199).
 */
export class SubstituteRule extends RuleData {
  /** @override */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      selector: selectorField(),
      replace: traitSelectorField(),
      with: traitSelectorField()
    };
  }
}

/**
 * A Trait or the Void Ring raised or lowered, with everything derived from it. It runs before the Rings, Insight, and
 * Wound Rank are worked out from the Traits, so it cannot test them or read the four Rings or Insight in its value
 * (module/documents/actor/rules.js, #175).
 */
export class TraitAdjustRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { StringField } = getDataFields();
    return {
      ...super.defineSchema(),
      predicate: predicateField([...TRAIT_ADJUST_UNSEEN_OPTIONS]),
      trait: new StringField({ required: true, blank: false, choices: ADJUSTABLE_TRAITS }),
      value: valueField(0, TRAIT_ADJUST_UNSEEN_PATHS)
    };
  }
}

/** Text shown with rolls matching `selector`. */
export class NoteRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { StringField } = getDataFields();
    return {
      ...super.defineSchema(),
      selector: selectorField(),
      text: new StringField({ required: true, blank: false })
    };
  }
}

/**
 * A roll option other rules' predicates test. With `toggleable`, the player turns it on and off through `value`
 * (positional rules stay manual this way: roadmap/STAGE-07-RULE-ENGINE.md decision 2).
 */
export class RollOptionRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { BooleanField, StringField } = getDataFields();
    return {
      ...super.defineSchema(),
      option: new StringField({ required: true, blank: false }),
      toggleable: new BooleanField({ initial: false }),
      value: new BooleanField({ initial: false })
    };
  }
}

/**
 * Ranks added to the Water Ring for movement only, as Blinded's -2.
 * game-rules/41_conditional_effects.md, p.89
 */
export class MovementRule extends RuleData {
  /** @override */
  static defineSchema() {
    return { ...super.defineSchema(), water: valueField(0) };
  }
}

/**
 * A condition this item or effect lets its owner put on the target of a successful roll matching `selector`, such as
 * Dazed on a hit. The roll's card offers it; nothing applies until someone clicks (AUTOMATION.md §4).
 */
export class ApplyConditionRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { NumberField } = getDataFields();
    return {
      ...super.defineSchema(),
      selector: selectorField(),
      condition: statusField(),
      // The condition's level, as a Fear Rank; null for a condition without one
      level: new NumberField({
        required: true,
        nullable: true,
        initial: null,
        integer: true,
        min: 1
      })
    };
  }
}

/** The owner cannot gain the status `condition`. */
export class ConditionImmunityRule extends RuleData {
  /** @override */
  static defineSchema() {
    return { ...super.defineSchema(), condition: statusField() };
  }
}

/**
 * A roll that ends the Active Effect carrying it: rolled on `event` by the affected actor's owner against `tn`
 * (Dazed and Stunned in the Reactions stage). After a failure the TN moves by `step`, never past `min`;
 * `onFailure` says what else a failure does.
 * game-rules/41_conditional_effects.md, p.89
 */
export class PeriodicSaveRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { NumberField, StringField } = getDataFields();
    return {
      ...super.defineSchema(),
      event: new StringField({ required: true, initial: "roundEnd", choices: SAVE_EVENTS }),
      // "ring:earth" or "trait:wil"
      // One of the Rings or Traits by key, so "trait:xyz" is an error rather than a roll that never happens (#173)
      roll: new StringField({
        required: true,
        blank: false,
        validate: value =>
          [
            ...CHOICE_LIST_VALUES.rings.map(ring => `ring:${ring}`),
            ...CHOICE_LIST_VALUES.traits.map(trait => `trait:${trait}`)
          ].includes(value),
        validationError:
          'must be "ring:" and a Ring, such as "ring:earth", or "trait:" and a Trait, such as "trait:wil"'
      }),
      tn: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 20 }),
      step: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
      min: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 5 }),
      onFailure: new StringField({ required: true, initial: "retry", choices: SAVE_FAILURES })
    };
  }
}

/**
 * Uses of a limited resource per period: adds `max` uses of `slug` each `per`. The one resource the system counts is
 * the Void Points a Round allows (STAGE-09 decision 6), so the slug is "void" and the period "round"; any other is
 * flagged rather than kept as a rule that does nothing (Ernie's ruling, #174).
 * game-rules/25_rings_and_traits.md, p.78
 */
export class ResourceRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { StringField } = getDataFields();
    return {
      ...super.defineSchema(),
      slug: new StringField({ required: true, initial: "void", choices: ["void"] }),
      max: valueField(1),
      per: new StringField({ required: true, initial: "round", choices: ["round"] })
    };
  }
}

/**
 * +XkY or +N on rolls others make against the owner: a roll with this actor as its target reads it, testing the
 * predicate against the owner's options with the roller's prefixed `target:`.
 */
export class OpponentModifierRule extends RuleData {
  /** @override */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      selector: selectorField(),
      roll: valueField(0),
      keep: valueField(0),
      total: valueField(0),
      type: typeField(),
      range: rangeField()
    };
  }
}

/**
 * Raises on rolls matching `selector`, and the maneuvers they buy: `cost` changes what `maneuver` costs, `cap`
 * changes how many Raises may be declared, and `minimum` is how many must be.
 * game-rules/28_raises.md, p.79
 * game-rules/38_maneuvers.md, p.86-87
 */
export class RaiseRuleRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { StringField } = getDataFields();
    return {
      ...super.defineSchema(),
      selector: selectorField(),
      maneuver: new StringField({
        required: true,
        nullable: true,
        initial: null,
        choices: MANEUVERS
      }),
      cost: valueField(0),
      cap: valueField(0),
      minimum: valueField(0)
    };
  }
}

/**
 * Skill rolls matching `selector` with no ranks count as `rank` ranks: the dice roll and explode, and Raises are
 * allowed (Unskilled Rolls).
 * game-rules/30_skill_rolls_expanded.md, p.80
 */
export class UnskilledAsRule extends RuleData {
  /** @override */
  static defineSchema() {
    return { ...super.defineSchema(), selector: selectorField(), rank: valueField(1) };
  }
}

/**
 * The action a roll matching `selector` takes, shown on its card; the system does not enforce it. `range` limits it
 * to attacks of that range, as a Technique that makes melee attacks a Simple Action.
 * game-rules/37_actions.md, p.85
 * game-rules/76_spider_clan.md, p.212
 */
export class ActionCostRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { StringField } = getDataFields();
    return {
      ...super.defineSchema(),
      selector: selectorField(),
      action: new StringField({ required: true, initial: "simple", choices: ACTION_TYPES }),
      range: rangeField()
    };
  }
}

/**
 * The XP price of what `selector` names: `trait:<trait>`, `ring:void`, `skill:<skill>`,
 * `skill-type:<type>`, `emphasis`, `item:<type>` for every item of a type, or `self` for the item carrying the rule.
 * `value` is the new price, a formula over the base price `@cost`, so "@cost - 1" is a discount of 1. A Trait, Ring,
 * or Skill is priced one rank at a time.
 * game-rules/48_character_creation_expanded.md, p.102-103
 */
export class CostRule extends RuleData {
  /** @override */
  static defineSchema() {
    return { ...super.defineSchema(), selector: selectorField(), value: valueField("@cost") };
  }
}

/**
 * A change to the gains or losses of Honor, Glory, Status, or Taint. `value` is the new size of each change in
 * points, a formula over its size `@points`: "@points + 1" gains one more, "0" ignores the change.
 * game-rules/43_honor.md, p.90-92
 * game-rules/44_glory.md, p.93
 * game-rules/45_status.md, p.93-95
 * game-rules/89_shadowlands_taint.md, p.274
 */
export class LedgerRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { StringField } = getDataFields();
    return {
      ...super.defineSchema(),
      track: new StringField({ required: true, initial: "honor", choices: LEDGER_TRACKS }),
      direction: new StringField({ required: true, initial: "gain", choices: LEDGER_DIRECTIONS }),
      value: valueField("@points")
    };
  }
}

/**
 * What the owner needs before the item can be added: `requires` is a predicate over the actor's roll options, with at
 * least one term, since an empty one would let anyone add the item (#172). A GM may add the item anyway. The label
 * explains the requirement to the player.
 */
export class PrerequisiteRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { ArrayField, AnyField } = getDataFields();
    return {
      ...super.defineSchema(),
      requires: new ArrayField(new AnyField({ serializable: true, nullable: false }), {
        validate: value => value.length > 0,
        validationError: "must list at least one term"
      })
    };
  }
}

/**
 * A choice made when the item is added to an actor, stored in `selection`. The item's other rules use it as
 * `{choice:<flag>}` in their text (module/utils/choices.js). The options are the rule's own `options`, or a built-in
 * `list`: Traits, Rings, or Skill items in the world and compendiums, limited to the Skill types in `filter`.
 */
export class ChoiceSetRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { ArrayField, SchemaField, StringField } = getDataFields();
    return {
      ...super.defineSchema(),
      flag: new StringField({
        required: true,
        blank: false,
        initial: "choice",
        validate: value => /^[a-z][a-z0-9-]*$/i.test(value),
        validationError: "must be letters, digits, and dashes"
      }),
      prompt: new StringField({ required: true, blank: true, initial: "" }),
      options: new ArrayField(
        new SchemaField({
          value: new StringField({ required: true, blank: false }),
          label: new StringField({ required: true, blank: true, initial: "" })
        })
      ),
      list: new StringField({
        required: true,
        nullable: true,
        initial: null,
        choices: CHOICE_LISTS
      }),
      filter: new ArrayField(new StringField({ required: true, blank: false })),
      // Not blank, or the StringField would store an empty string for "no selection yet"
      selection: new StringField({ required: true, nullable: true, blank: false, initial: null })
    };
  }
}

/**
 * An item given with this one: a School's Skills and Techniques. `uuid` names the item to copy; it may use
 * a `{choice:<flag>}`. `rank` is the School Rank it waits for (0 at once). A granted Skill comes with `skillRank` free
 * ranks and, when set, a free `emphasis`.
 * game-rules/48_character_creation_expanded.md, p.102
 */
export class GrantItemRule extends RuleData {
  /** @override */
  static defineSchema() {
    const { NumberField, StringField } = getDataFields();
    return {
      ...super.defineSchema(),
      uuid: new StringField({ required: true, blank: false }),
      rank: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
      skillRank: new NumberField({
        required: true,
        nullable: false,
        integer: true,
        min: 0,
        initial: 1
      }),
      emphasis: new StringField({ required: true, blank: true, initial: "" })
    };
  }
}

/**
 * Rule key to DataModel class.
 * @type {Readonly<Record<string, typeof RuleData>>}
 */
export const RULE_MODELS = Object.freeze({
  RollModifier: RollModifierRule,
  TNModifier: TNModifierRule,
  ArmorTN: ArmorTNRule,
  Reduction: ReductionRule,
  Wounds: WoundsRule,
  Initiative: InitiativeRule,
  FreeRaise: FreeRaiseRule,
  DiceRule: DiceRuleRule,
  Substitute: SubstituteRule,
  TraitAdjust: TraitAdjustRule,
  Note: NoteRule,
  RollOption: RollOptionRule,
  Movement: MovementRule,
  ApplyCondition: ApplyConditionRule,
  ConditionImmunity: ConditionImmunityRule,
  PeriodicSave: PeriodicSaveRule,
  Resource: ResourceRule,
  DamageSource: DamageSourceRule,
  Invulnerability: InvulnerabilityRule,
  Spirit: SpiritRule,
  OpponentModifier: OpponentModifierRule,
  RaiseRule: RaiseRuleRule,
  UnskilledAs: UnskilledAsRule,
  ActionCost: ActionCostRule,
  Cost: CostRule,
  Ledger: LedgerRule,
  Prerequisite: PrerequisiteRule,
  ChoiceSet: ChoiceSetRule,
  GrantItem: GrantItemRule
});

if (RULE_KEYS.some(key => !RULE_MODELS[key])) {
  throw new Error("Every key in config/rule-keys.js needs a model in data/rules/rule-models.js");
}

/**
 * Validate one stored rule. The model is built from a copy: a DataModel cleans the source it is given in place, which
 * would write every default into the stored rule. A field the key's model does not have is an error: a DataModel
 * would drop it without a word, so a misspelled `rnage` would leave a modifier on every range (#172).
 * @param {object} source - An entry of `system.rules`.
 * @returns {RuleData}
 * @throws {Error} When the key is unknown, a field is unknown, or a field fails validation.
 */
export function createRule(source) {
  const Model = RULE_MODELS[source?.key];
  if (!Model) {
    throw new Error(`Unknown rule key "${source?.key}"`);
  }
  const unknown = Object.keys(source).filter(name => !Object.hasOwn(Model.schema.fields, name));
  if (unknown.length) {
    throw new Error(
      `Unknown field ${unknown.map(name => `"${name}"`).join(", ")} on ${source.key}`
    );
  }
  return new Model(foundry.utils.deepClone(source), { strict: true });
}

const getDataFields = () => foundry.data.fields;

/**
 * A Trait named as a selector, "trait:agi": one of the eight Traits by key.
 * @returns {foundry.data.fields.StringField}
 */
function traitSelectorField() {
  return new (getDataFields().StringField)({
    required: true,
    blank: false,
    validate: value => CHOICE_LIST_VALUES.traits.some(trait => value === `trait:${trait}`),
    validationError: 'must be "trait:" and a Trait, such as "trait:agi"'
  });
}

/**
 * An attack range a rule is limited to, or null for every roll.
 * @returns {foundry.data.fields.StringField}
 */
function rangeField() {
  return new (getDataFields().StringField)({
    required: true,
    nullable: true,
    initial: null,
    choices: ATTACK_RANGES
  });
}

/**
 * A status id, as `CONFIG.statusEffects` registers it: "prone", "fullDefenseStance". Ids are compared as written, so
 * "Prone" is an error the editor shows rather than a status that never matches (#173).
 * @returns {foundry.data.fields.StringField}
 */
function statusField() {
  return new (getDataFields().StringField)({
    required: true,
    blank: false,
    validate: value => CONFIG.statusEffects.some(status => status.id === value),
    validationError: 'must be a status id, such as "prone" or "fatigued"'
  });
}

/**
 * A list of damage-source tags.
 * @param {string[]} [initial=[]]
 * @returns {foundry.data.fields.ArrayField}
 */
function tagsField(initial = []) {
  const { ArrayField, StringField } = getDataFields();
  return new ArrayField(new StringField({ required: true, blank: false }), { initial });
}
