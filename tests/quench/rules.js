import { SYS_ID } from "../../module/config/constants.js";
import { RULE_KEYS } from "../../module/config/rule-keys.js";
import { createRule } from "../../module/data/rules/rule-models.js";
import { summaryOf } from "../../module/documents/summary.js";
import { buildRuleView, parseRuleForm } from "../../module/documents/rule-fields.js";
import { FamilyBonusService } from "../../module/services/family-bonus.js";
import { getCheckContext } from "../../module/services/dice/check/collect.js";
import { getCheckBonus } from "../../module/utils/check-bonus.js";
import { T } from "../../module/utils/localization.js";
import { applyEffect } from "../../module/services/effects/apply.js";
import { rollTrait } from "../../module/services/dice/rolls/trait-roll.js";
import { rollSkill } from "../../module/services/dice/rolls/skill-roll.js";
import { getCreationFreeBonusSources } from "../../module/utils/xp-calculations.js";
import { migrateItemRules } from "../../module/setup/migrations/items/item-rules.js";
import { migrateStatusEffectRules } from "../../module/setup/migrations/actors/status-effect-rules.js";
import {
  migrateEffectSkillAttackRules,
  migrateItemSkillAttackRules
} from "../../module/setup/migrations/items/skill-attack-rules.js";
import { getTokenDeltaDocuments } from "../../module/setup/migrations/actors/unlinked-tokens.js";
import { createTestNPC, createTestPC } from "../fixtures/actor-fixtures.js";
import { createArmorData, createSkillData, createWeaponData } from "../fixtures/item-fixtures.js";
import {
  changeThroughSheet,
  cleanTest,
  createDrawnToken,
  settleChatNotifications,
  waitFor,
  watchConsole
} from "./helpers.js";

/** The smallest valid source for each rule key; every other field takes its default. */
const MINIMAL_RULES = {
  RollModifier: { key: "RollModifier", selector: "attack" },
  TNModifier: { key: "TNModifier", selector: "spell" },
  ArmorTN: { key: "ArmorTN" },
  Reduction: { key: "Reduction" },
  Wounds: { key: "Wounds" },
  Initiative: { key: "Initiative" },
  FreeRaise: { key: "FreeRaise", selector: "skill:iaijutsu" },
  DiceRule: { key: "DiceRule", selector: "damage" },
  Substitute: {
    key: "Substitute",
    selector: "skill:kenjutsu",
    replace: "trait:agi",
    with: "trait:ref"
  },
  TraitAdjust: { key: "TraitAdjust", trait: "str" },
  Note: { key: "Note", selector: "attack", text: "Note" },
  RollOption: { key: "RollOption", option: "quench" },
  Movement: { key: "Movement" },
  ApplyCondition: { key: "ApplyCondition", selector: "attack", condition: "dazed" },
  ConditionImmunity: { key: "ConditionImmunity", condition: "feared" },
  PeriodicSave: { key: "PeriodicSave", roll: "ring:earth" },
  Resource: { key: "Resource", slug: "void" },
  DamageSource: { key: "DamageSource" },
  Invulnerability: { key: "Invulnerability" },
  Spirit: { key: "Spirit" },
  OpponentModifier: { key: "OpponentModifier", selector: "attack" },
  RaiseRule: { key: "RaiseRule", selector: "attack" },
  UnskilledAs: { key: "UnskilledAs", selector: "skill-type:bugei" },
  ActionCost: { key: "ActionCost", selector: "attack" },
  Cost: { key: "Cost", selector: "self" },
  Ledger: { key: "Ledger" },
  Prerequisite: { key: "Prerequisite", requires: ["clan:crane"] },
  ChoiceSet: { key: "ChoiceSet" },
  GrantItem: { key: "GrantItem", uuid: "Item.quench" }
};

/**
 * An advantage that carries the given rules.
 * @param {object[]} rules
 * @param {string} [name]
 * @returns {object} Item creation data.
 */
function ruleItem(rules, name = "Quench Rules") {
  return { name, type: "advantage", system: { rules } };
}

/**
 * An Active Effect that carries the given rules.
 * @param {object[]} rules
 * @returns {object} ActiveEffect creation data.
 */
function ruleEffect(rules) {
  return { name: "Quench rule effect", system: { rules } };
}

/**
 * Pre-rule-engine shape of a Family item: the Trait bonus as a transferred effect change.
 * @param {string} trait
 * @returns {object} Item creation data.
 */
function effectFamily(trait) {
  return {
    name: "Quench effect Family",
    type: "family",
    effects: [
      {
        name: "Family bonus",
        transfer: true,
        system: { changes: [{ key: `system.traits.${trait}`, type: "add", value: "1" }] }
      }
    ]
  };
}

/**
 * Registers the `rules` batch: the rule DataModels, the engine on real actors (items, effects, worn armor,
 * predicates), the converted mechanics (Family and School bonuses, skill bonus fields, Defense Stance, Mounted,
 * Master of Blood), their migrations, the item sheet's Rules tab, and a rule reaching a roll.
 * @param {object} quench  The Quench API object.
 */
export function registerRulesTests(quench) {
  quench.registerBatch(
    `${SYS_ID}.rules`,
    context => {
      const { describe, it, after, afterEach, assert } = context;
      const clean = cleanTest(assert);
      const actors = [];
      const messages = [];
      const track = actor => (actors.push(actor), actor);

      afterEach(async () => {
        for (const actor of actors.splice(0)) {
          await actor.delete();
        }
      });

      // Chat messages go after core's pop-up cards for them have shown (helpers.js settleChatNotifications)
      after(async function () {
        this.timeout(30_000);
        await settleChatNotifications();
        for (const message of messages) {
          await message.delete();
        }
      });

      describe("Rule data models", () => {
        it("should give every rule key a model that fills its defaults", () => {
          assert.sameMembers(Object.keys(MINIMAL_RULES), [...RULE_KEYS]);
          for (const source of Object.values(MINIMAL_RULES)) {
            const rule = createRule(source);
            assert.equal(rule.key, source.key);
            assert.equal(rule.priority, 100, source.key);
            assert.deepEqual(rule.predicate, [], source.key);
          }
          assert.equal(createRule(MINIMAL_RULES.RollModifier).roll, 0);
          assert.equal(createRule(MINIMAL_RULES.RollModifier).type, "untyped");
          assert.equal(createRule(MINIMAL_RULES.FreeRaise).value, 1);
          assert.isNull(createRule(MINIMAL_RULES.DiceRule).explode);
          assert.isFalse(createRule(MINIMAL_RULES.RollOption).toggleable);
          assert.equal(createRule(MINIMAL_RULES.ArmorTN).mode, "add");
          assert.isNull(createRule(MINIMAL_RULES.ArmorTN).range);
          assert.isFalse(createRule(MINIMAL_RULES.RollModifier).optional);
          assert.deepInclude(createRule(MINIMAL_RULES.PeriodicSave), {
            event: "roundEnd",
            tn: 20,
            step: 0,
            min: 5,
            onFailure: "retry"
          });
          assert.deepInclude(createRule(MINIMAL_RULES.Resource), { max: 1, per: "round" });
          assert.isNull(createRule(MINIMAL_RULES.ApplyCondition).level);
          assert.equal(createRule(MINIMAL_RULES.Cost).value, "@cost");
          assert.deepInclude(createRule(MINIMAL_RULES.Ledger), {
            track: "honor",
            direction: "gain",
            value: "@points"
          });
          assert.deepInclude(createRule(MINIMAL_RULES.ChoiceSet), {
            flag: "choice",
            selection: null
          });
          assert.deepInclude(createRule(MINIMAL_RULES.GrantItem), {
            rank: 0,
            skillRank: 1,
            emphasis: ""
          });
          assert.equal(createRule(MINIMAL_RULES.ActionCost).action, "simple");
          assert.deepInclude(createRule(MINIMAL_RULES.RaiseRule), {
            maneuver: null,
            cost: 0,
            cap: 0,
            minimum: 0
          });
        });

        it("should keep formulas, numbers, and predicate objects", () => {
          const rule = createRule({
            key: "ArmorTN",
            value: "@rings.air + 1",
            predicate: ["status:defenseStance", { not: "status:prone" }, { gte: ["ring:air", 2] }]
          });
          assert.equal(rule.value, "@rings.air + 1");
          assert.deepEqual(rule.predicate[1], { not: "status:prone" });
          assert.equal(createRule({ key: "Reduction", value: 3 }).value, 3);
        });

        it("should reject an unknown key and invalid fields", () => {
          assert.throws(() => createRule({ key: "Nope" }), /Unknown rule key/);
          assert.throws(() => createRule({ key: "RollModifier" }), /selector/);
          assert.throws(() => createRule({ key: "TraitAdjust", trait: "luck" }), /trait/);
          assert.throws(
            () => createRule({ key: "ArmorTN", value: { n: 1 } }),
            /number or a formula/
          );
          assert.throws(() => createRule({ key: "ArmorTN", value: " " }), /number or a formula/);
          assert.throws(
            () => createRule({ key: "DiceRule", selector: "x", explode: "x" }),
            /explode/
          );
        });

        // #172
        it("should reject a field the key does not have, a formula that does not parse, and an empty requires", () => {
          assert.throws(
            () => createRule({ key: "RollModifier", selector: "attack", roll: 1, rnage: "melee" }),
            /Unknown field "rnage" on RollModifier/
          );
          assert.throws(
            () => createRule({ key: "RollModifier", selector: "attack", roll: "abc" }),
            /number or a formula/
          );
          assert.throws(
            () => createRule({ key: "TNModifier", selector: "any", value: "toString(1)" }),
            /number or a formula/
          );
          assert.throws(() => createRule({ key: "Prerequisite", requires: [] }), /requires/);
          assert.throws(() => createRule({ key: "Prerequisite" }), /requires/);
          assert.equal(
            createRule({ key: "TNModifier", selector: "any", value: "1 / @x" }).value,
            "1 / @x"
          );
        });

        // #172
        it("should show the error in the editor's view, and give a cleared value field its default", () => {
          assert.match(
            buildRuleView({ key: "RollModifier", selector: "attack", roll: "abc" }).error,
            /number or a formula/
          );
          assert.match(
            buildRuleView({ key: "RollModifier", selector: "attack", rnage: "melee" }).error,
            /Unknown field/
          );
          const freeRaise = { key: "FreeRaise", selector: "any", value: 2 };
          assert.equal(parseRuleForm(freeRaise, { value: "" }).value, 1, "FreeRaise's default");
          assert.equal(parseRuleForm(freeRaise, { value: " 3 " }).value, 3);
          assert.isNull(buildRuleView(parseRuleForm(freeRaise, { value: "" })).error);
        });
      });

      describe("Engine on actors", () => {
        it(
          "should apply item and effect rules to Armor TN, Reduction, Wounds, and Initiative",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: items and effects" }));
            const before = {
              armor: actor.system.armorTn.current,
              reduction: actor.system.armorTn.reduction,
              healthy: actor.system.woundLevels.healthy.value,
              init: actor.system.initiative.roll
            };
            await actor.createEmbeddedDocuments("Item", [
              ruleItem([
                { key: "Reduction", value: 2 },
                { key: "Wounds", perRank: 3 },
                { key: "Initiative", roll: 1 }
              ])
            ]);
            await actor.createEmbeddedDocuments("ActiveEffect", [
              ruleEffect([{ key: "ArmorTN", value: 5 }])
            ]);
            assert.equal(actor.system.armorTn.current, before.armor + 5);
            assert.equal(actor.system.armorTn.reduction, before.reduction + 2);
            assert.equal(actor.system.woundLevels.healthy.value, before.healthy + 3);
            assert.equal(actor.system.initiative.roll, before.init + 1);
          })
        );

        // #246, Ernie's ruling: a Wounds rule means the same on a manual-mode NPC, its Wounds per rank added to the
        // GM's ranks as the formula adds them
        it(
          "should add a Wounds rule's Wounds per rank to a manual-mode NPC's ranks",
          clean(async () => {
            const npc = track(
              await createTestNPC({
                name: "Rule engine: manual NPC",
                system: { woundMode: "manual" }
              })
            );
            const ranks = () =>
              ["healthy", "nicked", "out"].map(key => npc.system.woundLevels[key].value);
            const before = ranks();
            await npc.createEmbeddedDocuments("Item", [ruleItem([{ key: "Wounds", perRank: 4 }])]);
            assert.deepEqual(
              ranks(),
              before.map((value, i) => value + 4 * (i + 1)),
              "+4, +8, +12"
            );
          })
        );

        it(
          "should not apply a disabled effect's rules",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: disabled" }));
            const before = actor.system.armorTn.current;
            await actor.createEmbeddedDocuments("ActiveEffect", [
              { ...ruleEffect([{ key: "ArmorTN", value: 5 }]), disabled: true }
            ]);
            assert.equal(actor.system.armorTn.current, before);
          })
        );

        it(
          "should apply a rule on armor only while the armor is worn",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: armor" }));
            const [armor] = await actor.createEmbeddedDocuments("Item", [
              createArmorData("Quench Armor", 0, 0, {
                system: { rules: [{ key: "ArmorTN", value: 4 }] }
              })
            ]);
            const unworn = actor.system.armorTn.current;
            assert.notInclude([...actor.rollOptions], "armor:worn");
            await armor.update({ "system.equipped": true });
            assert.equal(actor.system.armorTn.current, unworn + 4);
            assert.include([...actor.rollOptions], "armor:worn");
          })
        );

        it(
          "should seed roll options from statuses, Rings, Traits, and the Wound Rank",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: options" }));
            await actor.toggleStatusEffect("prone", { active: true });
            const options = [...actor.rollOptions];
            assert.include(options, "status:prone");
            assert.include(options, `ring:air:${actor.system.rings.air}`);
            assert.include(options, `trait:ref:${actor.system._derived.traitsEff.ref}`);
            assert.include(options, `ring:void:${actor.system.rings.void.rank}`);
            assert.include(options, "wound:healthy");
          })
        );

        it(
          "should gate a rule on the actor's options through its predicate",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: predicate" }));
            await actor.createEmbeddedDocuments("Item", [
              ruleItem([{ key: "ArmorTN", value: 3, predicate: ["status:prone"] }])
            ]);
            const standing = actor.system.armorTn.current;
            await actor.toggleStatusEffect("prone", { active: true });
            // Prone's own -10 counts against melee attacks only, so the Armor TN shows the rule's +3
            // game-rules/41_conditional_effects.md, p.89
            assert.equal(actor.system.armorTn.current, standing + 3);
            assert.equal(actor.system.armorTn.vs.melee, -10);
          })
        );

        it(
          "should turn on a predicate of another rule with a RollOption rule",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: option" }));
            const before = actor.system.armorTn.current;
            const [item] = await actor.createEmbeddedDocuments("Item", [
              ruleItem([
                { key: "RollOption", option: "higher-ground", toggleable: true, value: false },
                { key: "ArmorTN", value: 2, predicate: ["higher-ground"] }
              ])
            ]);
            assert.equal(actor.system.armorTn.current, before);
            const rules = foundry.utils.deepClone(item._source.system.rules);
            rules[0].value = true;
            await item.update({ "system.rules": rules });
            assert.equal(actor.system.armorTn.current, before + 2);
          })
        );

        it("should warn once for an invalid rule and still apply the other rules", async () => {
          const watch = watchConsole(["warn"]);
          try {
            const actor = track(await createTestPC({ name: "Rule engine: invalid" }));
            const before = actor.system.armorTn.current;
            await actor.createEmbeddedDocuments("Item", [
              ruleItem([
                { key: "ArmorTN", value: "nope(" },
                { key: "Nope" },
                { key: "ArmorTN", value: 1 }
              ])
            ]);
            await actor.update({ "system.suffered": 1 });
            assert.equal(actor.system.armorTn.current, before + 1);
          } finally {
            watch.stop();
          }
          const ruleWarnings = watch.messages.filter(m => m.includes("Quench Rules"));
          assert.lengthOf(ruleWarnings, 2, ruleWarnings.join("\n"));
        });

        // #42
        it(
          "should add a RollModifier on a Trait to the Trait roll made without the dialog",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: roll" }));
            const ref = actor.system._derived.traitsEff.ref;
            await actor.createEmbeddedDocuments("Item", [
              ruleItem([{ key: "RollModifier", selector: "trait:ref", roll: 1, keep: 1 }])
            ]);
            assert.deepEqual(getCheckBonus(actor, { kind: "trait", trait: "ref" }), {
              roll: 1,
              keep: 1,
              total: 0
            });
            const message = await rollTrait({
              actor,
              traitName: "ref",
              traitRank: ref,
              askForOptions: false
            });
            messages.push(message);
            assert.include(message.rolls[0].formula, `${ref + 1}d10xa10k${ref + 1}`);
          })
        );

        // game-rules/41_conditional_effects.md, p.89
        // #41
        it(
          "should give Mounted +1k0 to a Skill weapon attack on an unmounted target",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: rider" }));
            const target = track(await createTestNPC({ name: "Rule engine: footman" }));
            const [, katana] = await actor.createEmbeddedDocuments("Item", [
              createSkillData("Kenjutsu", 2, "agi"),
              { name: "Katana", type: "weapon", system: { associatedSkill: "kenjutsu" } }
            ]);
            await actor.toggleStatusEffect("mounted", { active: true });
            const token = await createDrawnToken(
              (await target.getTokenDocument({ x: 0, y: 0 })).toObject()
            );
            try {
              canvas.tokens.setTargets([token.id]);
              const agi = actor.system.traits.agi;
              const message = await rollSkill({
                actor,
                traitRank: agi,
                skillRank: 2,
                skillName: "Kenjutsu",
                skillTrait: "agi",
                askForOptions: false,
                rollType: "attack",
                weaponId: katana.id
              });
              messages.push(message);
              assert.deepInclude(
                message.system.pool,
                { roll: agi + 3, keep: agi },
                "Agility + 2 + 1"
              );
            } finally {
              canvas.tokens.setTargets([]);
              await token.delete();
            }
          })
        );
      });

      describe("Converted mechanics", () => {
        it(
          "should raise the Trait and its Ring by a Family TraitAdjust rule that XP and the arrows read",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: family" }));
            const [family] = await actor.createEmbeddedDocuments("Item", [
              {
                name: "Quench Family",
                type: "family",
                system: { rules: [{ key: "TraitAdjust", trait: "str", value: 1 }] }
              }
            ]);
            await actor.setFlag(SYS_ID, "familyItemUuid", family.uuid);
            assert.equal(actor.system.traits.str, actor._source.system.traits.str + 1);
            assert.equal(FamilyBonusService.getBonus(actor, "str"), 1);
            assert.deepEqual(getCreationFreeBonusSources(actor, "str"), { rules: 1, legacy: 0 });
          })
        );

        // game-rules/49_improving_your_character.md, p.104
        it(
          "should count a School's Void bonus in Insight but not an effect's",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: insight" }));
            const before = actor.system.insight.points;
            await actor.createEmbeddedDocuments("Item", [
              {
                name: "Quench School",
                type: "school",
                system: { rules: [{ key: "TraitAdjust", trait: "void", value: 1 }] }
              }
            ]);
            assert.equal(actor.system.insight.points, before + 10, "the School's Void rank");
            await actor.createEmbeddedDocuments("ActiveEffect", [
              ruleEffect([
                { key: "TraitAdjust", trait: "void", value: 1 },
                { key: "TraitAdjust", trait: "str", value: 1 },
                { key: "TraitAdjust", trait: "per", value: 1 }
              ])
            ]);
            assert.equal(actor.system.rings.void.rank, actor._source.system.rings.void.rank + 2);
            assert.equal(actor.system.rings.water, actor._source.system.traits.str + 1);
            assert.equal(
              actor.system.insight.points,
              before + 10,
              "the effect's ranks do not count"
            );
          })
        );

        // #72
        // game-rules/59_high_skills.md, p.135-136
        it(
          "should add Courtier's Mastery Insight at Rank 3 and Rank 7",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: courtier" }));
            const before = actor.system.insight.points;
            const [courtier] = await actor.createEmbeddedDocuments("Item", [
              createSkillData("Courtier", 2, "awa")
            ]);
            assert.equal(actor.system.insight.points, before + 2, "Rank 2: the ranks only");
            await courtier.update({ "system.rank": 3 });
            assert.equal(actor.system.insight.points, before + 3 + 3, "Rank 3: +3");
            await courtier.update({ "system.rank": 7 });
            assert.equal(actor.system.insight.points, before + 7 + 10, "Rank 7: +7 more");
          })
        );

        // game-rules/89_shadowlands_taint.md, p.279
        it(
          "should add the Taint Rank to a Lost character's physical Trait rolls and give no Void Points",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: lost" }));
            await actor.update({ "system.shadowTaint.rank": 5 });
            assert.equal(actor.system.rings.void.max, 0, "no Void Points");
            const lost = T("l5r4.ui.taint.lost");
            const bonusOn = spec =>
              collectAndRoll(actor, spec).then(message =>
                message.system.modifiers.filter(m => m.label === lost).map(m => m.total)
              );
            assert.deepEqual(await bonusOn({ traitName: "agi" }), [5], "Agility");
            assert.deepEqual(await bonusOn({ traitName: "int" }), [], "Intelligence is mental");
            await actor.update({ "system.shadowTaint.rank": 4 });
            assert.deepEqual(await bonusOn({ traitName: "agi" }), [], "Rank 4 is not Lost");
            assert.equal(
              actor.system.rings.void.max,
              actor.system.rings.void.rank - 1,
              "Level 4: one less"
            );
          })
        );

        // #147
        // game-rules/89_shadowlands_taint.md, p.278-279
        // game-rules/31_combat_round.md, p.81
        it(
          "should add a Lost character's Taint Rank to the Initiative rolled, PC and NPC",
          clean(async () => {
            const pc = track(
              await createTestPC({
                name: "Rule engine: lost initiative",
                system: { traits: { ref: 3 }, insight: { autoCalculate: false, rank: 2 } }
              })
            );
            const npc = track(
              await createTestNPC({
                name: "Rule engine: lost initiative NPC",
                system: { traits: { ref: 3 } }
              })
            );
            const combat = await foundry.documents.Combat.implementation.create({ scene: null });
            try {
              // The combat returns its combatants in turn order, not the order given
              const combatants = await combat.createEmbeddedDocuments("Combatant", [
                { actorId: pc.id },
                { actorId: npc.id }
              ]);
              const formulaOf = actor =>
                combatants.find(c => c.actorId === actor.id)._getInitiativeFormula();
              const formulas = () => [formulaOf(pc), formulaOf(npc)];
              await pc.update({ "system.shadowTaint.rank": 4 });
              await npc.update({ "system.shadowTaint.rank": 4 });
              assert.deepEqual(formulas(), ["5d10xa10k3", "4d10xa10k3"], "Rank 4 is not Lost");
              await pc.update({ "system.shadowTaint.rank": 5 });
              await npc.update({ "system.shadowTaint.rank": 5 });
              assert.deepEqual(formulas(), ["5d10xa10k3+5", "4d10xa10k3+5"], "Lost at Rank 5");
              await pc.update({ "system.rings.void.rank": 6 });
              assert.equal(formulas()[0], "5d10xa10k3", "a Ring at 6 holds out until Rank 7");
            } finally {
              await combat.delete();
            }
          })
        );

        // Void Points held drop to a maximum the Taint lowers (#124)
        // game-rules/89_shadowlands_taint.md, p.278-279
        it(
          "should lower the Void Points held when Taint lowers their maximum",
          clean(async function () {
            this.timeout(10_000);
            const actor = track(await createTestPC({ name: "Rule engine: tainted void" }));
            await actor.update({ "system.rings.void.rank": 2, "system.rings.void.value": 2 });
            await actor.update({ "system.shadowTaint.rank": 4 });
            assert.isTrue(
              await waitFor(() => actor._source.system.rings.void.value === 1),
              "Level 4: one less"
            );
            await actor.update({ "system.shadowTaint.rank": 5 });
            assert.isTrue(
              await waitFor(() => actor._source.system.rings.void.value === 0),
              "Lost: none"
            );
            // A held count under the maximum stays
            await actor.update({ "system.shadowTaint.rank": 0 });
            assert.equal(actor._source.system.rings.void.value, 0);
          })
        );

        // game-rules/33_wounds.md, p.82
        it(
          "should never give Healthy a penalty from a wound penalty modifier",
          clean(async () => {
            const pc = track(await createTestPC({ name: "Rule engine: healthy" }));
            const npc = track(await createTestNPC({ name: "Rule engine: healthy NPC" }));
            for (const actor of [pc, npc]) {
              await actor.update({ "system.woundsPenaltyMod": 5 });
              assert.equal(actor.system.woundLevels.healthy.penaltyEff, 0, actor.type);
              assert.equal(actor.system.woundLevels.nicked.penaltyEff, 8, "Nicked 3 + 5");
            }
            // The NPC sheet's rows
            assert.equal(npc.system.visibleWoundLevels.healthy.penaltyEff, 0);
          })
        );

        it(
          "should raise the Void Ring with a School TraitAdjust rule",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: void" }));
            const before = actor.system.rings.void.rank;
            await actor.createEmbeddedDocuments("Item", [
              {
                name: "Quench School",
                type: "school",
                system: { rules: [{ key: "TraitAdjust", trait: "void", value: 1 }] }
              }
            ]);
            assert.equal(actor.system.rings.void.rank, before + 1);
          })
        );

        it(
          "should treat skill bonus fields as a RollModifier that reaches the skill's formula",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: skill" }));
            const [skill] = await actor.createEmbeddedDocuments("Item", [
              createSkillData("Kenjutsu", 2, "agi", {
                system: { rollBonus: 1, keepBonus: 1, totalBonus: 3 }
              })
            ]);
            const agi = actor.system._derived.traitsEff.agi;
            assert.deepEqual(getCheckBonus(actor, { kind: "skill", skill: "kenjutsu" }), {
              roll: 1,
              keep: 1,
              total: 3
            });
            // The flat bonus the roll adds shows too (#192)
            assert.equal(skill.system.rollFormula, `${agi + 2 + 1}k${agi + 1}+3`);
          })
        );

        // #236: a Skill or spell button reads the rules its roll reads, Dazed's on every roll among them
        it(
          "should show a Dazed character's -3k0 on Skill and spell buttons",
          clean(async () => {
            const actor = track(
              await createTestPC({
                name: "Rule engine: dazed labels",
                system: { traits: { agi: 4, int: 4 } }
              })
            );
            const created = await actor.createEmbeddedDocuments("Item", [
              createSkillData("Kenjutsu", 3, "agi"),
              { name: "Quench Spark", type: "spell", system: { ring: "fire", mastery: 1 } }
            ]);
            const skillId = created.find(i => i.type === "skill").id;
            const spellId = created.find(i => i.type === "spell").id;
            const label = id => actor.items.get(id).system;
            const agi = actor.system._derived.traitsEff.agi;
            assert.equal(label(skillId).rollFormula, `${agi + 3}k${agi}`, "before");
            const [, castRoll, castKeep] = label(spellId)
              .castFormula.match(/^(\d+)k(\d+)$/)
              .map(Number);
            await actor.toggleStatusEffect("dazed", { active: true });
            assert.equal(label(skillId).rollFormula, `${agi}k${agi}`, "the Skill button");
            // A pool keeps no more dice than it rolls
            // game-rules/26_special_dice_rules.md, p.77
            assert.equal(
              label(spellId).castFormula,
              `${castRoll - 3}k${Math.min(castKeep, castRoll - 3)}`,
              "the cast button"
            );
          })
        );

        // #256, Ernie's ruling: a weapon's row shows the rules for its default range, as its attack rolls
        // game-rules/36_stances.md, p.84
        it(
          "should show Full Attack's +2k1 on a melee weapon's row and not on a bow's",
          clean(async () => {
            const actor = track(
              await createTestPC({
                name: "Rule engine: weapon rows",
                system: { traits: { agi: 3, ref: 3 } }
              })
            );
            const created = await actor.createEmbeddedDocuments("Item", [
              createSkillData("Kenjutsu", 3, "agi"),
              createSkillData("Kyujutsu", 3, "ref"),
              { name: "Quench Katana", type: "weapon", system: { associatedSkill: "Kenjutsu" } },
              {
                name: "Quench Yumi",
                type: "weapon",
                system: { associatedSkill: "Kyujutsu", isBow: true }
              }
            ]);
            const row = name => actor.items.get(created.find(i => i.name === name).id);
            assert.equal(row("Quench Katana").attackFormula, "6k3", "before");
            await actor.toggleStatusEffect("fullAttackStance", { active: true });
            assert.equal(row("Quench Katana").attackFormula, "8k4", "melee: +2k1");
            assert.equal(row("Quench Yumi").attackFormula, "6k3", "a bow's row: none");
          })
        );

        // #199: a summary describes the rule the engine applies
        it(
          "should summarize rules with choices and defaults filled, and refuse a Substitute the roll ignores",
          clean(async () => {
            const { lines } = summaryOf({
              rules: [
                { key: "ChoiceSet", flag: "Ring", list: "rings", selection: "fire" },
                { key: "RollModifier", selector: "ring:{choice:ring}", roll: 1, keep: 1 },
                { key: "Invulnerability" }
              ]
            });
            const fire = game.i18n.localize("l5r4.ui.mechanics.rings.fire");
            assert.include(lines[0], fire, "the pick is named, not its key");
            assert.include(lines[1], `+1k1 on ${fire}`, "the choice filled in");
            assert.include(lines[2], "jade, crystal, obsidian", "the model's defaults");
            for (const value of ["agi", "ring:fire"]) {
              assert.throws(
                () =>
                  createRule({
                    key: "Substitute",
                    selector: "skill",
                    replace: value,
                    with: "trait:str"
                  }),
                /trait/,
                value
              );
            }
          })
        );

        // #259, Ernie's ruling (#174): a weapon's Cost rule prices purchases while the weapon is carried
        it(
          "should price a Skill with a carried weapon's Cost rule",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: weapon Cost" }));
            await actor.createEmbeddedDocuments("Item", [createSkillData("Kenjutsu", 3, "agi")]);
            const spent = () =>
              actor.system._xp.entries
                .filter(e => e.type === "skill" && e.name === "Kenjutsu")
                .reduce((sum, e) => sum + e.delta, 0);
            const before = spent();
            await actor.createEmbeddedDocuments("Item", [
              {
                name: "Quench Nemuranai",
                type: "weapon",
                system: {
                  associatedSkill: "Kenjutsu",
                  rules: [{ key: "Cost", selector: "skill:kenjutsu", value: "@cost - 1" }]
                }
              }
            ]);
            assert.isAbove(before, 0, "Kenjutsu 3 was bought");
            assert.isBelow(spent(), before, "each rank costs 1 less");
          })
        );

        // #258: a choice not yet made is named by its prompt, so no pack item's summary shows a placeholder
        it(
          "should name open choices by their prompts on every pack item",
          clean(async () => {
            const { lines } = summaryOf({
              rules: [
                { key: "ChoiceSet", flag: "trait", prompt: "Which Trait?", list: "traits" },
                { key: "TraitAdjust", trait: "{choice:trait}", value: -1 }
              ]
            });
            assert.equal(lines[1], "[Which Trait?] -1");
            const placeholders = [];
            for (const pack of game.packs.filter(p => p.metadata.packageName === SYS_ID)) {
              if (pack.documentName !== "Item") {
                continue;
              }
              for (const item of await pack.getDocuments()) {
                const found = summaryOf(item.system).lines.filter(line => /\{choice:/i.test(line));
                placeholders.push(...found.map(line => `${item.name}: ${line}`));
              }
            }
            assert.deepEqual(placeholders, [], "no placeholder on any pack item");
          })
        );

        // #192: a label shows the pool its roll rolls, under the Ten Dice Rule
        // game-rules/26_special_dice_rules.md, p.77
        it(
          "should label a Skill and an unskilled weapon with the pool their rolls roll",
          clean(async () => {
            const actor = track(
              await createTestPC({ name: "Rule engine: labels", system: { traits: { agi: 5 } } })
            );
            // Found by type: the server can return the created items in another order
            const created = await actor.createEmbeddedDocuments("Item", [
              createSkillData("Kenjutsu", 7, "agi"),
              createWeaponData("Quench Bo", 2, 2, {
                system: { associatedSkill: "Bojutsu", fallbackTrait: "agi" }
              })
            ]);
            const skill = created.find(item => item.type === "skill");
            const bo = created.find(item => item.type === "weapon");
            assert.equal(skill.system.rollFormula, "10k6", "Agility 5, Kenjutsu 7: 12k5");
            await actor.createEmbeddedDocuments("Item", [
              {
                name: "Quench agile",
                type: "advantage",
                system: { rules: [{ key: "RollModifier", selector: "trait:agi", roll: 1 }] }
              }
            ]);
            assert.equal(bo.attackFormula, "6k5", "no Bojutsu: Agility 5 and its +1k0");
          })
        );

        for (const [path, create] of [
          ["the stance template", actor => applyEffect(actor, "defenseStance")],
          [
            "the token status toggle",
            actor => actor.toggleStatusEffect("defenseStance", { active: true })
          ]
        ]) {
          // game-rules/36_stances.md, p.84
          it(
            "should add Air Ring plus Defense rank to Armor TN for a Defense Stance from " + path,
            clean(async () => {
              const actor = track(
                await createTestPC({
                  name: "Rule engine: defense",
                  system: { traits: { ref: 3, awa: 3 } }
                })
              );
              await actor.createEmbeddedDocuments("Item", [createSkillData("Defense", 2, "ref")]);
              const before = actor.system.armorTn.current;
              await create(actor);
              assert.equal(actor.system.rings.air, 3);
              assert.equal(actor.system.armorTn.current, before + 3 + 2);
            })
          );
        }

        // Stunned sets the Armor TN and nothing else adds (roadmap/STAGE-09 decision 3)
        // game-rules/41_conditional_effects.md, p.89
        it(
          "should set a Stunned Armor TN to 5 plus armor, with nothing from the Defense Stance",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: defense stunned" }));
            await actor.toggleStatusEffect("stunned", { active: true });
            const stunned = actor.system.armorTn.current;
            assert.equal(stunned, 5 + actor.system.armorTn.bonus);
            await actor.toggleStatusEffect("defenseStance", { active: true });
            assert.equal(actor.system.armorTn.current, stunned);
          })
        );

        // game-rules/41_conditional_effects.md, p.89
        it(
          "should give Mounted +1k0 on attacks against an unmounted target only",
          clean(async () => {
            const rider = track(await createTestPC({ name: "Rule engine: rider" }));
            const target = track(await createTestNPC({ name: "Rule engine: target" }));
            const attackBonus = against => {
              const { modifiers } = getCheckContext(rider, { kind: "attack", target: against });
              return modifiers.reduce((sum, m) => [sum[0] + m.roll, sum[1] + m.keep], [0, 0]);
            };
            assert.deepEqual(attackBonus(target), [0, 0]);
            await rider.toggleStatusEffect("mounted", { active: true });
            assert.deepEqual(attackBonus(target), [1, 0]);
            assert.deepEqual(attackBonus(null), [0, 0]);
            await target.toggleStatusEffect("mounted", { active: true });
            assert.deepEqual(attackBonus(target), [0, 0]);
          })
        );

        // game-rules/58_skills_overview.md, p.133
        it(
          "should give a Skill at Rank 10 a Free Raise on its own rolls",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: mastery" }));
            const [skill] = await actor.createEmbeddedDocuments("Item", [
              createSkillData("Kenjutsu", 9, "agi")
            ]);
            assert.equal(
              getCheckContext(actor, { kind: "skill", skill: "kenjutsu" }).freeRaises,
              0
            );
            await skill.update({ "system.rank": 10 });
            assert.equal(
              getCheckContext(actor, { kind: "skill", skill: "kenjutsu" }).freeRaises,
              1
            );
            assert.equal(
              getCheckContext(actor, { kind: "skill", skill: "iaijutsu" }).freeRaises,
              0,
              "only that Skill's rolls"
            );
          })
        );

        it(
          "should count modifiers of one type once in the roll, as on the sheet",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: typed" }));
            await actor.createEmbeddedDocuments("Item", [
              ruleItem(
                [{ key: "RollModifier", selector: "trait", roll: 1, keep: 1, type: "kata" }],
                "Quench A"
              ),
              ruleItem(
                [{ key: "RollModifier", selector: "trait", roll: 1, keep: 1, type: "kata" }],
                "Quench B"
              )
            ]);
            const agi = actor.system.traits.agi;
            const message = await rollTrait({
              actor,
              traitName: "agi",
              traitRank: agi,
              askForOptions: false
            });
            messages.push(message);
            assert.deepInclude(
              message.system.pool,
              { roll: agi + 1, keep: agi + 1 },
              "the Trait plus one +1k1"
            );
          })
        );

        it(
          "should make Master of Blood a RollOption the maho roll reads",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: maho" }));
            assert.isFalse(actor.rollOptions.has("master-of-blood"));
            await actor.createEmbeddedDocuments("Item", [
              ruleItem([{ key: "RollOption", option: "master-of-blood" }], "Master of Blood")
            ]);
            assert.isTrue(actor.rollOptions.has("master-of-blood"));
          })
        );
      });

      /** A Trait roll with no dialog, kept for cleanup. */
      const collectAndRoll = async (actor, { traitName }) => {
        const message = await rollTrait({
          actor,
          traitName,
          traitRank: actor.system.traits[traitName],
          askForOptions: false
        });
        messages.push(message);
        return message;
      };

      /**
       * Run migrateItemRules on each item, in one migration run.
       * @param {Item[]} items
       * @returns {Promise<string[]>} What the run noted for the GM
       */
      const migrateItems = async items => {
        const run = { force: false, migrated: 0, failed: 0, notes: [] };
        for (const item of items) {
          await migrateItemRules(item, run);
        }
        return run.notes;
      };

      /**
       * Run migrateStatusEffectRules on each of an actor's effects.
       * @param {Actor} actor
       */
      const migrateEffects = async actor => {
        for (const effect of actor.effects) {
          await migrateStatusEffectRules(effect);
        }
      };

      describe("Migrations into rules", () => {
        it(
          "should migrate a Family Trait effect into a TraitAdjust rule once, keeping the Trait",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: migrate family" }));
            const [family] = await actor.createEmbeddedDocuments("Item", [effectFamily("agi")]);
            const agi = actor.system.traits.agi;
            assert.equal(
              agi,
              actor._source.system.traits.agi + 1,
              "the effect applies before the migration"
            );

            await migrateItems(actor.items.contents);
            assert.deepEqual(family._source.system.rules, [
              { key: "TraitAdjust", trait: "agi", value: 1 }
            ]);
            assert.equal(family.effects.size, 0, "the emptied effect is deleted");
            assert.equal(actor.system.traits.agi, agi);

            await migrateItems(actor.items.contents);
            assert.lengthOf(family._source.system.rules, 1);
          })
        );

        it(
          "should migrate an item's freeRaises field into a FreeRaise rule on any roll, once",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: migrate free raises" }));
            const [item] = await actor.createEmbeddedDocuments("Item", [
              { name: "Lucky charm", type: "commonItem", system: { freeRaises: 2 } }
            ]);
            await migrateItems(actor.items.contents);
            await migrateItems(actor.items.contents);
            assert.deepEqual(item._source.system.rules, [
              { key: "FreeRaise", selector: "any", value: 2 }
            ]);
            assert.equal(item._source.system.freeRaises, 0);
            assert.equal(getCheckContext(actor, { kind: "skill" }).freeRaises, 2, "counted once");
            assert.equal(getCheckContext(actor, { kind: "damage" }).freeRaises, 0, "not on damage");
          })
        );

        // game-rules/89_shadowlands_taint.md, p.280
        it(
          "should give a Master of Blood advantage its RollOption and its +10 TN on other spells once",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: migrate maho" }));
            const [item] = await actor.createEmbeddedDocuments("Item", [
              { name: "Master of Blood", type: "advantage" }
            ]);
            await migrateItems(actor.items.contents);
            await migrateItems(actor.items.contents);
            assert.deepEqual(item._source.system.rules, [
              { key: "RollOption", option: "master-of-blood" },
              {
                key: "TNModifier",
                selector: "spell",
                value: 10,
                predicate: [{ not: "check:maho" }]
              }
            ]);
            assert.isTrue(actor.rollOptions.has("master-of-blood"));
            const tn = kind => getCheckContext(actor, { kind }).tnModifiers.map(m => m.value);
            assert.deepEqual(tn("spell"), [10], "a spell");
            assert.deepEqual(tn("maho"), [], "not maho");
          })
        );

        it(
          "should give a Defense Stance effect made without rules its rules back",
          clean(async () => {
            const actor = track(await createTestPC({ name: "Rule engine: migrate stance" }));
            const before = actor.system.armorTn.current;
            const created = await actor.createEmbeddedDocuments("ActiveEffect", [
              { name: "Defense Stance", statuses: ["defenseStance"] },
              { name: "Fear 3", statuses: ["feared"] }
            ]);
            // The server's result is not always in request order
            const stance = created.find(e => e.statuses.has("defenseStance"));
            const fear = created.find(e => e.statuses.has("feared"));
            // Stored as 3.2.1 left them: no rules, no group, Fear's Rank in a flag
            await stance.update({ "system.rules": [], "system.group": "" });
            await fear.update({
              "system.rules": [],
              "system.level": null,
              "duration.expiry": null,
              [`flags.${SYS_ID}.fearRank`]: 3
            });
            assert.equal(actor.system.armorTn.current, before, "no rules, no bonus");
            await migrateEffects(actor);
            assert.equal(actor.system.armorTn.current, before + actor.system.rings.air);
            assert.equal(stance.system.group, "stance");
            assert.equal(fear.system.level, 3, "Fear Rank moved to the level");
            assert.equal(fear.duration.expiry, "encounterEnd", "Fear ends with the encounter");
            assert.equal(
              getCheckContext(actor, { kind: "skill" }).modifiers[0].roll,
              -3,
              "Fear 3: -3k0"
            );
            await migrateEffects(actor);
            assert.lengthOf(stance._source.system.rules, 1, "running again adds nothing");
          })
        );

        it(
          "should migrate an unlinked token's own effects, keep them tracked, and add nothing to its delta",
          clean(async () => {
            const actor = track(
              await createTestNPC({
                name: "Rule engine: migrate token",
                prototypeToken: { actorLink: false }
              })
            );
            await actor.createEmbeddedDocuments("ActiveEffect", [
              { name: "Quench Actor Note", statuses: [] }
            ]);
            const data = await actor.getTokenDocument({ x: 0, y: 0 });
            const [token] = await canvas.scene.createEmbeddedDocuments("Token", [data.toObject()]);
            try {
              const [fear] = await token.actor.createEmbeddedDocuments("ActiveEffect", [
                { name: "Fear 2", statuses: ["feared"] }
              ]);
              // Stored as 3.2.1 left it in the delta
              await fear.update({
                "system.rules": [],
                "system.level": null,
                "duration.expiry": null,
                [`flags.${SYS_ID}.fearRank`]: 2
              });
              // An effect with no expiry is not tracked, as one loaded from a 3.2.1 world is not
              foundry.documents.ActiveEffect.registry.delete(fear);
              // Core copies the actor's effects into the delta when the token's first own effect is made
              const deltaIds = token.delta.effects.map(e => e.id);
              for (const effect of getTokenDeltaDocuments(token).effects) {
                await migrateStatusEffectRules(effect);
              }
              const migrated = token.delta.effects.get(fear.id);
              assert.equal(migrated.system.level, 2);
              assert.isNotEmpty(migrated.system.rules);
              assert.equal(migrated.duration.expiry, "encounterEnd");
              assert.isTrue(
                foundry.documents.ActiveEffect.registry.has(migrated),
                "tracked, so the end of the encounter reaches it"
              );
              assert.sameMembers(
                token.delta.effects.map(e => e.id),
                deltaIds,
                "the migration adds nothing to the delta"
              );
            } finally {
              await token.delete();
            }
          })
        );
      });

      describe("Item sheet Rules tab, JSON view", () => {
        it(
          "should save JSON typed into the Rules field as system.rules",
          clean(async () => {
            const [item] = await Item.createDocuments([ruleItem([], "Quench sheet rules")]);
            try {
              const sheet = item.sheet;
              sheet.rulesMode = "json";
              await sheet.render({ force: true });
              const json = '[{"key": "ArmorTN", "value": 2}]';
              await changeThroughSheet(sheet, "textarea[name=rulesJson]", json);
              assert.deepEqual(item._source.system.rules, [{ key: "ArmorTN", value: 2 }]);
              assert.equal(
                JSON.parse(sheet.element.querySelector("textarea[name=rulesJson]").value)[0].value,
                2
              );
              // Core animates a close for about a second, which would crowd Mocha's 2000 ms default
              await sheet.close({ animate: false });
            } finally {
              await item.delete();
            }
          })
        );

        it("should show an error and save nothing for text that is not a list of rules", async () => {
          const [item] = await Item.createDocuments([
            ruleItem([{ key: "Note", selector: "attack", text: "Kept" }], "Quench sheet bad rules")
          ]);
          const errors = [];
          const notify = ui.notifications.notify;
          ui.notifications.notify = function (message, type, options = {}) {
            if (type === "error") {
              errors.push(message);
            }
            return notify.call(this, message, type, { ...options, console: false });
          };
          const watch = watchConsole(["error"]);
          try {
            const sheet = item.sheet;
            sheet.rulesMode = "json";
            await sheet.render({ force: true });
            for (const text of ["[{", '{"key": "Note"}']) {
              const input = sheet.element.querySelector("textarea[name=rulesJson]");
              input.value = text;
              input.dispatchEvent(new Event("change", { bubbles: true }));
              await new Promise(resolve => setTimeout(resolve, 200));
            }
            await sheet.close({ animate: false });
          } finally {
            watch.stop();
            ui.notifications.notify = notify;
          }
          assert.lengthOf(errors, 2, errors.join("\n"));
          assert.match(errors[0], /not valid JSON/);
          assert.match(errors[1], /JSON list of objects/);
          assert.deepEqual(item._source.system.rules, [
            { key: "Note", selector: "attack", text: "Kept" }
          ]);
          await item.delete();
        });

        // #141
        it("should stay in the JSON view with the text as typed when Switch view cannot parse it", async () => {
          const [item] = await Item.createDocuments([ruleItem([], "Quench sheet switch view")]);
          const errors = [];
          const notify = ui.notifications.notify;
          ui.notifications.notify = function (message, type, options = {}) {
            if (type === "error") {
              errors.push(message);
            }
            return notify.call(this, message, type, { ...options, console: false });
          };
          const sheet = item.sheet;
          try {
            sheet.rulesMode = "json";
            await sheet.render({ force: true });
            sheet.element.querySelector("textarea[name=rulesJson]").value = "[{";
            sheet.element.querySelector('[data-action="toggle-rules-view"]').click();
            await new Promise(resolve => setTimeout(resolve, 300));
            assert.equal(sheet.rulesMode, "json", "the view does not switch");
            assert.equal(
              sheet.element.querySelector("textarea[name=rulesJson]").value,
              "[{",
              "the text is as typed"
            );
            assert.lengthOf(errors, 1, "the error says why");
            assert.match(errors[0], /not valid JSON/);
          } finally {
            ui.notifications.notify = notify;
            await sheet.close({ animate: false });
            await item.delete();
          }
        });
      });

      // #174: what a rule applies to
      describe("Rule scope", () => {
        it("should apply a legacy bow's roll rules only to rolls made with it", async () => {
          const actor = track(await createTestPC({ name: "Rules: archer" }));
          const [bow] = await actor.createEmbeddedDocuments("Item", [
            {
              name: "Rules: old bow",
              type: "bow",
              system: { rules: [{ key: "FreeRaise", selector: "attack", value: 1 }] }
            }
          ]);
          assert.equal(getCheckContext(actor, { kind: "attack" }).freeRaises, 0, "another attack");
          assert.equal(getCheckContext(actor, { kind: "attack", weapon: bow }).freeRaises, 1);
        });

        // #202, #229: a bow made now is created as the weapon the world migration makes of a stored one
        it("should create a legacy bow as a weapon marked as a bow, alone, owned, or in a new actor", async () => {
          const bowData = { name: "Rules: made bow", type: "bow", system: { str: 3 } };
          const world = track(await Item.create(bowData));
          const actor = track(await createTestPC({ name: "Rules: bowyer" }));
          const [owned] = await actor.createEmbeddedDocuments("Item", [bowData]);
          const carrier = track(
            await Actor.create({ name: "Rules: bow carrier", type: "pc", items: [bowData] })
          );
          for (const [label, bow] of [
            ["world", world],
            ["owned", owned],
            ["in a new actor", carrier.items.getName("Rules: made bow")]
          ]) {
            assert.equal(bow.type, "weapon", label);
            assert.include(bow.system, { isBow: true, str: 3, damageKeep: 0 }, label);
            assert.isNotEmpty(bow.system.derivedDamageFormula, `${label}: prepared as a weapon`);
          }
        });

        it("should price a kata by its own `self` Cost rule while it is not in use", async () => {
          const actor = track(await createTestPC({ name: "Rules: kata buyer" }));
          await actor.createEmbeddedDocuments("Item", [
            {
              name: "Rules: cheap kata",
              type: "kata",
              system: {
                ring: "air",
                mastery: 3,
                rules: [{ key: "Cost", selector: "self", value: "@cost - 1" }]
              }
            }
          ]);
          const entry = actor.system._xp.entries.find(e => e.name === "Rules: cheap kata");
          assert.equal(entry?.delta, 2, "Mastery 3, less 1");
        });

        it("should keep an effect's `self` Cost rule from pricing Trait ranks", async () => {
          const actor = track(
            await createTestPC({ name: "Rules: free ranks", system: { traits: { ref: 3 } } })
          );
          const before = actor.system._xp.spent;
          await actor.createEmbeddedDocuments("ActiveEffect", [
            {
              name: "Rules: stray self cost",
              system: { rules: [{ key: "Cost", selector: "self", value: "@cost * 0" }] }
            }
          ]);
          assert.equal(actor.system._xp.spent, before, "no rank becomes free");
        });

        it("should flag a Resource for anything but the Round's Void Points", () => {
          assert.throws(() => createRule({ key: "Resource", slug: "focus" }), /slug/);
          assert.throws(() => createRule({ key: "Resource", slug: "void", per: "day" }), /per/);
        });
      });

      // #173: selectors reach the rolls they name, whatever the case and spacing
      describe("Rule selectors", () => {
        /** The flat bonus a check's modifiers give, by label. */
        const bonusesOf = (actor, spec) =>
          Object.fromEntries(getCheckContext(actor, spec).modifiers.map(m => [m.label, m.total]));

        it("should give an attack with a Weapon Skill the skill rules, and a stat block's attack none", async () => {
          const actor = track(await createTestPC({ name: "Rules: skill selector" }));
          await actor.createEmbeddedDocuments("Item", [
            createSkillData("Kenjutsu", 2, "agi"),
            {
              name: "Rules: every Skill roll",
              type: "commonItem",
              system: {
                rules: [{ key: "RollModifier", selector: "skill", total: 3, label: "All" }]
              }
            }
          ]);
          assert.equal(bonusesOf(actor, { kind: "skill", skill: "kenjutsu" }).All, 3);
          assert.equal(bonusesOf(actor, { kind: "attack", skill: "kenjutsu" }).All, 3);
          assert.notProperty(bonusesOf(actor, { kind: "attack" }), "All");
        });

        it("should read selectors and Skill names in any case and spacing, and merchant as merch", async () => {
          const actor = track(await createTestPC({ name: "Rules: selector case" }));
          await actor.createEmbeddedDocuments("Item", [
            createSkillData("Commerce ", 2, "int", { system: { type: "merch", rollBonus: 1 } }),
            {
              name: "Rules: written loosely",
              type: "commonItem",
              system: {
                rules: [
                  { key: "RollModifier", selector: " Skill:COMMERCE", total: 1, label: "Name" },
                  { key: "RollModifier", selector: "skill-type:merchant", total: 2, label: "Type" }
                ]
              }
            }
          ]);
          const bonuses = bonusesOf(actor, { kind: "skill", skill: "Commerce" });
          assert.equal(bonuses.Name, 1);
          assert.equal(bonuses.Type, 2);
          assert.isTrue(
            getCheckContext(actor, { kind: "skill", skill: "commerce" }).modifiers.some(
              m => m.label === "Commerce" && m.roll === 1
            ),
            "the Skill's own roll bonus"
          );
        });

        it("should flag a condition that is no status id and a save naming no Ring or Trait", () => {
          assert.throws(
            () => createRule({ key: "ConditionImmunity", condition: "Prone" }),
            /status id/
          );
          assert.throws(
            () => createRule({ key: "ApplyCondition", selector: "attack", condition: "dazd" }),
            /status id/
          );
          assert.equal(
            createRule({ key: "ConditionImmunity", condition: "prone" }).condition,
            "prone"
          );
          assert.throws(() => createRule({ key: "PeriodicSave", roll: "trait:xyz" }), /roll/);
          assert.equal(createRule({ key: "PeriodicSave", roll: "trait:wil" }).roll, "trait:wil");
        });
      });

      // #175: the Wound Rank is found after the Wounds rules and before every other rule
      describe("Rule timing", () => {
        /** A PC with Earth 2 (Healthy holds 10 Wounds) and `rules` on an item. */
        const wounded = async (suffered, rules) => {
          const actor = track(
            await createTestPC({
              name: "Rules: wound timing",
              system: { traits: { sta: 2, wil: 2 }, suffered }
            })
          );
          await actor.createEmbeddedDocuments("Item", [
            { name: "Rules: wound timing", type: "commonItem", system: { rules } }
          ]);
          return actor;
        };
        const whileNicked = {
          key: "ArmorTN",
          value: 5,
          label: "Nicked",
          predicate: ["wound:nicked"]
        };

        it("should let an Armor TN rule test the Wound Rank", async () => {
          const healthy = await wounded(0, [whileNicked]);
          const nicked = await wounded(12, [whileNicked]);
          assert.isTrue(nicked.rollOptions.has("wound:nicked"));
          assert.equal(
            nicked.system.armorTn.current,
            healthy.system.armorTn.current + 5,
            "+5 while Nicked"
          );
        });

        it("should find the Wound Rank with the Wounds rules counted", async () => {
          const actor = await wounded(12, [
            { key: "Wounds", perRank: 5 },
            { ...whileNicked, predicate: ["wound:healthy"], label: "Healthy" }
          ]);
          assert.isTrue(actor.rollOptions.has("wound:healthy"), "Healthy holds 15 with the rule");
          assert.include(
            actor.armorRules.map(r => r.value),
            5,
            "the rule testing it sees Healthy"
          );
        });

        it("should flag what a Wounds or TraitAdjust rule can never see", () => {
          assert.throws(
            () => createRule({ key: "Wounds", perRank: 1, predicate: ["wound:nicked"] }),
            /cannot test wound:/
          );
          assert.throws(
            () =>
              createRule({
                key: "TraitAdjust",
                trait: "str",
                value: 1,
                predicate: [{ gte: ["ring:fire", 3] }]
              }),
            /cannot test ring:/
          );
          assert.throws(
            () => createRule({ key: "TraitAdjust", trait: "str", value: "@rings.air" }),
            /runs before/
          );
          assert.equal(
            createRule({ key: "TraitAdjust", trait: "void", value: "@rings.void.rank" }).value,
            "@rings.void.rank"
          );
        });
      });

      // #173: an attack now reads "skill" rules, so the world's copies of a rule written for both lose the double
      describe("Skill and attack rules in stored data", () => {
        const twins = [
          { key: "TNModifier", selector: "skill", value: 5, predicate: ["consumed-perfection"] },
          { key: "TNModifier", selector: "attack", value: 5, predicate: ["consumed-perfection"] },
          { key: "TNModifier", selector: "spell", value: 5, predicate: ["consumed-perfection"] }
        ];

        it("should drop an item's attack copy and leave its other rules", async () => {
          const actor = track(await createTestPC({ name: "Rules: twin item" }));
          const [item] = await actor.createEmbeddedDocuments("Item", [
            { name: "Rules: written twice", type: "disadvantage", system: { rules: twins } }
          ]);
          await migrateItemSkillAttackRules(item);
          assert.deepEqual(
            item._source.system.rules.map(r => r.selector),
            ["skill", "spell"]
          );
          await migrateItemSkillAttackRules(item);
          assert.lengthOf(item._source.system.rules, 2, "a second run changes nothing");
        });

        it("should keep a stored Fatigued's skill rule off attacks, so an attack takes the penalty once", async () => {
          const actor = track(await createTestPC({ name: "Rules: old Fatigued" }));
          await actor.createEmbeddedDocuments("Item", [createSkillData("Kenjutsu", 2, "agi")]);
          const old = [
            { key: "TNModifier", selector: "skill", value: "5 * @level" },
            { key: "TNModifier", selector: "attack", value: "5 * @level" }
          ];
          const [effect] = await actor.createEmbeddedDocuments("ActiveEffect", [
            {
              name: "Rules: Fatigued from 4.0.0",
              statuses: ["fatigued"],
              system: { level: 1, rules: old }
            }
          ]);
          const tnOf = spec =>
            getCheckContext(actor, spec).tnModifiers.reduce((sum, m) => sum + m.value, 0);
          assert.equal(tnOf({ kind: "attack", skill: "kenjutsu" }), 10, "before: counted twice");
          await migrateEffectSkillAttackRules(effect);
          assert.equal(tnOf({ kind: "attack", skill: "kenjutsu" }), 5);
          assert.equal(tnOf({ kind: "attack" }), 5, "a stat block's attack");
          assert.equal(tnOf({ kind: "skill", skill: "kenjutsu" }), 5);
        });
      });
    },
    { displayName: "L5R4: Rule engine" }
  );
}
