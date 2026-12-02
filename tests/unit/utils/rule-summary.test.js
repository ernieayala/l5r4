import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RULE_KEYS } from "../../../module/config/rule-keys.js";
import {
  formatPool,
  buildRuleSummary,
  buildRulesSummary,
  buildSelectorPhrase,
  formatSigned,
  SUMMARY_KEYS
} from "../../../module/utils/rule-summary.js";

const lang = JSON.parse(readFileSync("lang/en.json", "utf8"));

/** Whether a dotted key holds a string in lang/en.json. */
const hasKey = key => typeof key.split(".").reduce((node, part) => node?.[part], lang) === "string";

/** Every localization key a phrase uses, nested phrases included. */
const keysOf = phrase => [
  phrase.key,
  ...Object.values(phrase.data ?? {})
    .filter(value => value && typeof value === "object")
    .flatMap(keysOf)
];

/** One rule per key, with every optional field set, so each variant's key is used. */
const SAMPLES = [
  {
    key: "RollModifier",
    selector: "skill:kenjutsu",
    roll: 1,
    keep: 1,
    total: 5,
    range: "melee",
    optional: true
  },
  { key: "TNModifier", selector: "trait:ref", value: -5 },
  { key: "ArmorTN", value: 5, range: "ranged" },
  { key: "ArmorTN", value: 10, mode: "base" },
  { key: "ArmorTN", value: 5, mode: "total" },
  { key: "Reduction", value: 3 },
  { key: "Reduction", value: 10, except: ["jade"] },
  { key: "Wounds", perRank: 2, penalty: -1 },
  { key: "Initiative", roll: 1, keep: 0, total: 0 },
  { key: "FreeRaise", selector: "ring:fire", value: 1 },
  { key: "DiceRule", selector: "damage", explode: 9, rerollOnes: true },
  { key: "Substitute", selector: "skill", replace: "trait:agi", with: "trait:ref" },
  { key: "TraitAdjust", trait: "void", value: 1 },
  { key: "Note", selector: "attack", text: "Katana, Core Rulebook p.204" },
  { key: "RollOption", option: "higher-ground", toggleable: true },
  { key: "Movement", water: -2 },
  { key: "ApplyCondition", selector: "attack", condition: "dazed" },
  { key: "ConditionImmunity", condition: "fatigued" },
  { key: "PeriodicSave", roll: "ring:earth", tn: 20 },
  { key: "PeriodicSave", roll: "trait:wil", tn: 15, step: -5, min: 5, onFailure: "endNextRound" },
  { key: "DiceRule", selector: "attack", explode: null, rerollOnes: false },
  { key: "Invulnerability", harmedBy: ["jade"], only: ["fire"] },
  { key: "GrantItem", uuid: "Compendium.l5r4-enhanced.skills.Item.now", rank: 0 },
  { key: "Cost", selector: "skill-type:bugei", value: "@cost - 1" },
  { key: "Resource", slug: "void", max: 2, per: "skirmish" },
  { key: "DamageSource", selector: "damage", tags: ["jade"], ignoreReduction: 5 },
  { key: "Invulnerability", harmedBy: ["jade", "crystal"] },
  { key: "Spirit", harmedBy: ["jade"] },
  { key: "OpponentModifier", selector: "attack", roll: -1, range: "melee" },
  { key: "RaiseRule", selector: "attack", maneuver: "feint", cost: -1, cap: 1, minimum: 1 },
  { key: "UnskilledAs", selector: "skill-type:low", rank: 1 },
  { key: "ActionCost", selector: "spell", action: "complex" },
  { key: "Cost", selector: "emphasis", value: "@cost - 1" },
  { key: "Cost", selector: "self", value: 2 },
  { key: "Cost", selector: "item:kata", value: 1 },
  { key: "Ledger", track: "glory", direction: "loss", value: "@points + 1" },
  { key: "Prerequisite", requires: ["skill:kenjutsu"], label: "Kenjutsu 1" },
  { key: "ChoiceSet", flag: "weapon", prompt: "Pick a weapon skill" },
  { key: "ChoiceSet", flag: "weapon", selection: "Kenjutsu" },
  { key: "GrantItem", uuid: "Compendium.l5r4-enhanced.skills.Item.abc", rank: 2 }
];

describe("buildRuleSummary", () => {
  it("should have a summary key for every rule key, each in lang/en.json", () => {
    for (const key of RULE_KEYS) {
      expect(SUMMARY_KEYS[key], key).toBe(`l5r4.ui.ruleSummary.${key}`);
      expect(hasKey(SUMMARY_KEYS[key]), key).toBe(true);
    }
  });

  it("should cover every rule key with a sample, and every key a sample uses is in lang/en.json", () => {
    expect(new Set(SAMPLES.map(rule => rule.key))).toEqual(new Set(RULE_KEYS));
    for (const rule of SAMPLES) {
      const keys = buildRuleSummary(rule).flatMap(keysOf);
      expect(keys.length, rule.key).toBeGreaterThan(0);
      for (const key of keys.filter(k => k.startsWith("l5r4."))) {
        expect(hasKey(key), `${rule.key}: ${key}`).toBe(true);
      }
    }
  });

  it("should write a modifier's pool and the rolls it names", () => {
    const [line, range, optional] = buildRuleSummary(SAMPLES[0]);
    expect(line).toEqual({
      key: "l5r4.ui.ruleSummary.RollModifier",
      data: {
        bonus: "+1k1+5",
        rolls: {
          key: "l5r4.ui.ruleSummary.selector.named",
          data: { name: { key: "l5r4.ui.ruleSummary.text", data: { text: "Kenjutsu" } } }
        }
      }
    });
    expect(range.key).toBe("l5r4.ui.ruleSummary.range.melee");
    expect(optional.key).toBe("l5r4.ui.ruleSummary.optional");
  });

  it("should say an ActionCost limited to one attack range is limited to it", () => {
    const rule = { key: "ActionCost", selector: "attack", action: "simple", range: "melee" };
    expect(buildRuleSummary(rule).map(line => line.key)).toEqual([
      "l5r4.ui.ruleSummary.ActionCost",
      "l5r4.ui.ruleSummary.range.melee"
    ]);
    expect(buildRuleSummary({ ...rule, range: null })).toHaveLength(1);
  });

  it("should name a Trait through its own key and a condition through its status name", () => {
    expect(buildSelectorPhrase("trait:ref").data.name.key).toBe("l5r4.ui.mechanics.traits.ref");
    expect(buildRuleSummary(SAMPLES[16])[0].data.condition.key).toBe("l5r4.ui.statusEffects.dazed");
  });

  it("should name a granted item through the resolver it is given", () => {
    const [line] = buildRuleSummary(SAMPLES.at(-1), { itemName: () => "Kenjutsu" });
    expect(line.data).toEqual({ item: "Kenjutsu", rank: 2 });
  });

  // #199: each line says what the engine does
  describe("Lines that match the engine", () => {
    const keysOfRule = rule => buildRuleSummary(rule).map(line => line.key);

    it("should name what a Cost prices, not rolls", () => {
      const named = selector => buildRuleSummary({ key: "Cost", selector, value: 2 })[0].data.what;
      expect(named("trait:ref")).toEqual({ key: "l5r4.ui.mechanics.traits.ref", data: {} });
      expect(named("ring:void")).toEqual({ key: "l5r4.ui.mechanics.rings.void", data: {} });
      expect(named("skill:kenjutsu").data.text).toBe("Kenjutsu");
      expect(named("skill-type:bugei").key).toBe("l5r4.ui.ruleSummary.priced.skillType");
    });

    it("should say a total Armor TN adds armor, and a base one is a ceiling", () => {
      const lineOf = mode => buildRuleSummary({ key: "ArmorTN", value: 5, mode })[0].key;
      expect(lineOf("total")).toBe("l5r4.ui.ruleSummary.armorTn.total");
      expect(lang.l5r4.ui.ruleSummary.armorTn.total).toContain("plus armor");
      expect(lang.l5r4.ui.ruleSummary.armorTn.base).toContain("at most");
    });

    it("should name the sources a partial Invulnerability covers", () => {
      const [line] = buildRuleSummary({
        key: "Invulnerability",
        harmedBy: ["jade"],
        only: ["fire"]
      });
      expect(line).toEqual({
        key: "l5r4.ui.ruleSummary.invulnerableOnly",
        data: { only: "fire", harmedBy: "jade" }
      });
    });

    it("should give a PeriodicSave's step, floor, and what a failure does", () => {
      expect(
        keysOfRule({
          key: "PeriodicSave",
          roll: "trait:wil",
          tn: 15,
          step: -5,
          min: 5,
          onFailure: "endNextRound"
        })
      ).toEqual([
        "l5r4.ui.ruleSummary.PeriodicSave",
        "l5r4.ui.ruleSummary.saveStep",
        "l5r4.ui.ruleSummary.saveEndsNextRound"
      ]);
    });

    it("should say a GrantItem at rank 0 grants at once, and a DiceRule with neither field changes nothing", () => {
      expect(keysOfRule({ key: "GrantItem", uuid: "x", rank: 0 })).toEqual([
        "l5r4.ui.ruleSummary.grantNow"
      ]);
      expect(keysOfRule({ key: "DiceRule", selector: "attack", explode: null })).toEqual([
        "l5r4.ui.ruleSummary.diceUnchanged"
      ]);
    });

    it("should name a ChoiceSet's pick: an option's label, a Trait or Ring, or a Skill item", () => {
      const chosen = (rule, itemName) =>
        buildRuleSummary({ key: "ChoiceSet", flag: "pick", ...rule }, { itemName })[0].data
          .selection;
      expect(chosen({ list: "rings", selection: "fire" })).toEqual({
        key: "l5r4.ui.mechanics.rings.fire",
        data: {}
      });
      expect(chosen({ list: "traits", selection: "str" }).key).toBe("l5r4.ui.mechanics.traits.str");
      expect(
        chosen({ list: "skills", selection: "Compendium.x.Item.y" }, () => "Kenjutsu")
      ).toEqual({ key: "l5r4.ui.ruleSummary.text", data: { text: "Kenjutsu" } });
      expect(chosen({ options: [{ value: "a", label: "Ally" }], selection: "a" }).data.text).toBe(
        "Ally"
      );
    });
  });

  it("should say when a rule has a predicate", () => {
    const [line] = buildRuleSummary({
      key: "RollModifier",
      selector: "attack",
      roll: 1,
      predicate: ["status:mounted"]
    });
    expect(line.key).toBe("l5r4.ui.ruleSummary.when");
    expect(line.data.when).toEqual({ key: "l5r4.ui.statusEffects.mounted", data: {} });
    expect(line.data.rule.key).toBe("l5r4.ui.ruleSummary.RollModifier");
  });

  // A card or sheet says a rule's conditions in words, never as the rule's JSON
  describe("Predicates in words", () => {
    const strings = JSON.parse(readFileSync("lang/en.json", "utf8"));
    const lookup = key => key.split(".").reduce((node, part) => node?.[part], strings);
    const words = phrase => {
      if (typeof phrase !== "object" || phrase === null) {
        return String(phrase);
      }
      const template = lookup(phrase.key);
      expect(template, phrase.key).toBeTypeOf("string");
      return template.replace(/\{(\w+)\}/g, (_m, name) => words(phrase.data[name]));
    };
    const when = predicate =>
      words(
        buildRuleSummary({ key: "RollModifier", selector: "damage", roll: 1, predicate })[0].data
          .when
      );

    it("should name a Weapon Skill's rank and weapon, as Kenjutsu's pack rules write them", () => {
      expect(when([{ gte: ["skill:kenjutsu", 3] }, "weapon:skill:kenjutsu"])).toBe(
        "Kenjutsu 3 or higher, with a Kenjutsu weapon"
      );
    });

    it("should name ranks, statuses, Wound Ranks, targets, and alternatives", () => {
      expect(when(["ring:fire:3", { lt: ["insight", 2] }])).toBe("Fire 3, Insight Rank below 2");
      expect(when(["status:prone", "wound:nicked"])).toBe("Prone, while Nicked");
      expect(when(["target:status:prone", { not: "armor:worn" }])).toBe(
        "against a target that is Prone, not wearing armor"
      );
      expect(when([{ or: ["check:attack", "duel:strike"] }])).toBe(
        "on attack rolls or the duel's Strike"
      );
    });

    it("should leave an option it cannot name as written", () => {
      expect(when(["quench:custom", { odd: 1 }])).toBe('quench:custom, {"odd":1}');
    });

    // #258: every roll kind a check option names, and a `not` around several conditions as one
    it("should name Initiative and plain rolls, and group a not around an or", () => {
      expect(when(["check:initiative"])).toBe("on Initiative rolls");
      expect(when(["check:roll"])).toBe("on plain dice rolls");
      expect(when([{ not: { or: ["check:attack", "check:damage"] } }])).toBe(
        "not (on attack rolls or on damage rolls)"
      );
    });

    // #258: a selector reads as the engine files it, whatever its case and spaces
    it("should name a selector written in any case as its lower-case form", () => {
      expect(words(buildSelectorPhrase("Skill:Kenjutsu "))).toBe("Kenjutsu rolls");
      expect(words(buildSelectorPhrase("trait: Ref"))).toBe(
        `${lookup("l5r4.ui.mechanics.traits.ref")} rolls`
      );
      expect(words(buildSelectorPhrase("Attack"))).toBe("attack rolls");
      expect(words(buildSelectorPhrase("initiative"))).toBe("Initiative rolls");
      const priced = buildRuleSummary({ key: "Cost", selector: "Skill:Kenjutsu ", value: 1 })[0];
      expect(words(priced.data.what)).toBe("Kenjutsu");
    });

    // #258: a condition with a level names it, as a Fear Rank
    it("should name an ApplyCondition's level", () => {
      const [line] = buildRuleSummary({
        key: "ApplyCondition",
        selector: "attack",
        condition: "feared",
        level: 3
      });
      expect(words(line.data.condition)).toBe(
        `${lookup("l5r4.ui.statusEffects.feared")} at level 3`
      );
    });
  });

  it("should give a line, not an error, for an unknown or broken rule", () => {
    expect(buildRuleSummary({ key: "Nope" })).toEqual([
      { key: "l5r4.ui.ruleSummary.unknown", data: { key: "Nope" } }
    ]);
    expect(buildRuleSummary(null)[0].key).toBe("l5r4.ui.ruleSummary.unknown");
    expect(buildRuleSummary({ key: "TNModifier" })[0].data.value).toBe("+0");
  });

  it("should join the lines of a rule list, and take a missing list as none", () => {
    expect(buildRulesSummary([SAMPLES[1], SAMPLES[5]])).toHaveLength(2);
    expect(buildRulesSummary(undefined)).toEqual([]);
  });
});

describe("The formatSigned and formatPool helpers", () => {
  // #245: a formula sits in parentheses, its sign outside, so it never runs into the "k"
  it("should sign numbers and set formulas apart", () => {
    expect(formatSigned(2)).toBe("+2");
    expect(formatSigned(-1)).toBe("-1");
    expect(formatSigned("3")).toBe("+3");
    expect(formatSigned("@rings.air")).toBe("+(@rings.air)");
    expect(formatSigned("-@level")).toBe("-(@level)");
  });

  it("should write a pool as dice and a flat bonus", () => {
    expect(formatPool({ roll: 1 })).toBe("+1k0");
    expect(formatPool({ keep: 1, total: 5 })).toBe("+0k1+5");
    expect(formatPool({ total: -5 })).toBe("-5");
    expect(formatPool({})).toBe("+0");
  });

  it("should keep formula dice apart from the k", () => {
    expect(formatPool({ roll: "@rings.air", keep: "@rings.air" })).toBe(
      "+(@rings.air)k(@rings.air)"
    );
    expect(formatPool({ keep: "floor(@traits.str / 2)" })).toBe("+0k(floor(@traits.str / 2))");
    expect(formatPool({ roll: "-@level" })).toBe("-(@level)k0");
    expect(formatPool({ roll: "@school.rank" })).toBe("+(@school.rank)k0");
  });
});
