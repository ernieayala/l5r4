/**
 * Condition Manager Integration Tests
 *
 * Tests the ConditionManagerApplication ApplicationV2 dialog for toggling status conditions.
 * Verifies that conditions can be added/removed via the multi-checkbox interface
 * and that ActiveEffects are created/deleted correctly.
 *
 * Key Test Areas:
 * - Condition list filtering (excludes stances)
 * - ActiveEffect creation when condition toggled on
 * - ActiveEffect deletion when condition toggled off
 * - Multiple conditions can be active simultaneously
 * - Stances are properly excluded from the list
 *
 * @module tests/quench/apps/condition-manager
 */

import { SYS_ID } from "../../../module/config/constants.js";
import { STATUS_EFFECTS } from "../../../module/config/status-effects.js";
import { createTestPC } from "../../fixtures/actor-fixtures.js";
import ConditionManagerApplication from "../../../module/apps/condition-manager.js";
import { checkEffects, guardRolls, settleFullDefense } from "../helpers.js";

export function registerConditionManagerTests(quench) {
  quench.registerBatch(
    `${SYS_ID}.apps.condition-manager`,
    context => {
      const { describe, it, assert, before, after, beforeEach, afterEach } = context;

      // Taking the Full Defense Stance opens its roll dialog
      // game-rules/36_stances.md, p.84
      guardRolls(context);

      describe("ConditionManagerApplication application", () => {
        let actor;

        before(async () => {
          // Create test actor using fixture
          actor = await createTestPC({
            name: "Condition manager: test character",
            system: {
              traits: {
                ref: 3,
                awa: 3,
                sta: 3,
                wil: 3,
                agi: 3,
                int: 3,
                str: 3,
                per: 3
              }
            }
          });
        });

        after(async () => {
          if (actor) {
            await settleFullDefense(actor);
            await actor.delete();
          }
        });

        beforeEach(async () => {
          // Clean up all effects before each test
          if (actor) {
            await settleFullDefense(actor);
          }
          if (actor && actor.effects) {
            const effectIds = Array.from(actor.effects).map(e => e.id);
            if (effectIds.length > 0) {
              await actor.deleteEmbeddedDocuments("ActiveEffect", effectIds);
            }
            actor.reset();
          }
        });

        afterEach(async () => {
          // Clean up after each test
          if (actor && actor.effects) {
            const effectIds = Array.from(actor.effects).map(e => e.id);
            if (effectIds.length > 0) {
              await actor.deleteEmbeddedDocuments("ActiveEffect", effectIds);
            }
          }
        });

        describe("Initialization", () => {
          it("should create ConditionManagerApplication instance with actor", () => {
            const manager = new ConditionManagerApplication(actor);

            assert.exists(manager, "Manager created");
            assert.equal(manager.actor, actor, "Actor reference stored");
          });

          it("should throw error if created without actor", () => {
            assert.throws(
              () => new ConditionManagerApplication(null),
              "ConditionManagerApplication requires an actor"
            );
          });
        });

        describe("Condition list preparation", () => {
          it("should exclude stance effects from condition list", async () => {
            const manager = new ConditionManagerApplication(actor);
            const context = await manager._prepareContext({});

            const conditionList = context.conditionList;

            // Verify no stances in the list
            const stanceIds = [
              "attackStance",
              "fullAttackStance",
              "defenseStance",
              "fullDefenseStance",
              "centerStance"
            ];

            for (const stanceId of stanceIds) {
              const hasStance = conditionList.some(c => c.id === stanceId);
              assert.isFalse(hasStance, `Stance ${stanceId} should be excluded`);
            }
          });

          it("should include non-stance conditions in list", async () => {
            const manager = new ConditionManagerApplication(actor);
            const context = await manager._prepareContext({});

            const conditionList = context.conditionList;

            // Verify some known non-stance conditions are present
            const expectedConditions = ["blinded", "dazed", "fatigued", "prone", "stunned"];

            for (const conditionId of expectedConditions) {
              const hasCondition = conditionList.some(c => c.id === conditionId);
              assert.isTrue(hasCondition, `Condition ${conditionId} should be included`);
            }
          });

          it("should mark active conditions correctly", async () => {
            // Add a condition to the actor
            await actor.createEmbeddedDocuments("ActiveEffect", [
              {
                name: "Dazed",
                img: `systems/${SYS_ID}/assets/icons/dazed.webp`,
                statuses: ["dazed"]
              }
            ]);

            const manager = new ConditionManagerApplication(actor);
            const context = await manager._prepareContext({});

            const dazedCondition = context.conditionList.find(c => c.id === "dazed");

            assert.exists(dazedCondition, "Dazed condition in list");
            assert.isTrue(dazedCondition.active, "Dazed marked as active");
          });

          it("should uncheck a condition removed elsewhere while it is open", async () => {
            const [dazed] = await actor.createEmbeddedDocuments("ActiveEffect", [
              { name: "Dazed", statuses: ["dazed"] }
            ]);
            const manager = new ConditionManagerApplication(actor);
            await manager.render(true);
            const checked = () =>
              manager.element.querySelector("multi-checkbox").value.includes("dazed");
            assert.isTrue(checked(), "checked while the effect exists");

            await dazed.delete();
            await new Promise(resolve => setTimeout(resolve, 300));
            assert.isFalse(checked(), "unchecked after the effect is deleted");
            await manager.close({ animate: false });
          });

          it("should mark inactive conditions correctly", async () => {
            // Don't add any conditions
            const manager = new ConditionManagerApplication(actor);
            const context = await manager._prepareContext({});

            const blindedCondition = context.conditionList.find(c => c.id === "blinded");

            assert.exists(blindedCondition, "Blinded condition in list");
            assert.isFalse(blindedCondition.active, "Blinded marked as inactive");
          });
        });

        describe("Condition toggling", () => {
          it("should create ActiveEffect when condition toggled on", async () => {
            // ARRANGE - Verify no effects initially
            assert.equal(actor.effects.size, 0, "No effects initially");

            // Find a non-stance condition definition
            const statusDef = STATUS_EFFECTS.find(s => s.id === "blinded");
            assert.exists(statusDef, "Blinded status definition exists");

            // ACT - Create the effect (simulating what _onOptionClick does)
            await actor.createEmbeddedDocuments("ActiveEffect", [
              {
                name: game.i18n.localize(statusDef.name),
                img: statusDef.img,
                statuses: ["blinded"],
                flags: {
                  [SYS_ID]: {
                    conditionId: "blinded"
                  }
                }
              }
            ]);

            // ASSERT
            const effect = actor.effects.find(e => e.statuses.has("blinded"));

            assert.exists(effect, "Blinded effect created");
            assert.equal(effect.statuses.size, 1, "Effect has one status");
            assert.isTrue(effect.statuses.has("blinded"), "Effect has blinded status");
            assert.equal(effect.flags[SYS_ID]?.conditionId, "blinded", "Condition ID flag set");
          });

          it("should delete ActiveEffect when condition toggled off", async () => {
            // ARRANGE - Create an effect first
            await actor.createEmbeddedDocuments("ActiveEffect", [
              {
                name: "Dazed",
                img: `systems/${SYS_ID}/assets/icons/dazed.webp`,
                statuses: ["dazed"],
                flags: {
                  [SYS_ID]: {
                    conditionId: "dazed"
                  }
                }
              }
            ]);

            assert.equal(actor.effects.size, 1, "One effect initially");

            // ACT - Remove the effect (simulating what _onOptionClick does)
            const effectToRemove = actor.effects.find(e => e.statuses.has("dazed"));
            await effectToRemove.delete();

            // ASSERT
            assert.equal(actor.effects.size, 0, "Effect removed");
            const stillExists = actor.effects.find(e => e.statuses.has("dazed"));
            assert.notExists(stillExists, "Dazed effect no longer exists");
          });

          it("should handle multiple conditions simultaneously", async () => {
            // ARRANGE - Add multiple conditions
            await actor.createEmbeddedDocuments("ActiveEffect", [
              {
                name: "Blinded",
                img: `systems/${SYS_ID}/assets/icons/blinded.webp`,
                statuses: ["blinded"]
              },
              {
                name: "Dazed",
                img: `systems/${SYS_ID}/assets/icons/dazed.webp`,
                statuses: ["dazed"]
              },
              {
                name: "Prone",
                img: `systems/${SYS_ID}/assets/icons/prone.webp`,
                statuses: ["prone"]
              }
            ]);

            // ASSERT
            assert.equal(actor.effects.size, 3, "Three effects created");

            const hasBlinded = actor.effects.some(e => e.statuses.has("blinded"));
            const hasDazed = actor.effects.some(e => e.statuses.has("dazed"));
            const hasProne = actor.effects.some(e => e.statuses.has("prone"));

            assert.isTrue(hasBlinded, "Blinded effect exists");
            assert.isTrue(hasDazed, "Dazed effect exists");
            assert.isTrue(hasProne, "Prone effect exists");

            // ACT - Remove one condition
            const dazedEffect = actor.effects.find(e => e.statuses.has("dazed"));
            await dazedEffect.delete();

            // ASSERT - Other conditions remain
            assert.equal(actor.effects.size, 2, "Two effects remain");
            assert.isTrue(
              actor.effects.some(e => e.statuses.has("blinded")),
              "Blinded still exists"
            );
            assert.isTrue(
              actor.effects.some(e => e.statuses.has("prone")),
              "Prone still exists"
            );
            assert.isFalse(
              actor.effects.some(e => e.statuses.has("dazed")),
              "Dazed removed"
            );
          });
        });

        describe("Stance exclusion", () => {
          it("should not include stance effects in condition list even if active", async () => {
            // ARRANGE - Add a stance effect to the actor
            await actor.createEmbeddedDocuments("ActiveEffect", [
              {
                name: "Full Attack Stance",
                img: `systems/${SYS_ID}/assets/icons/full-attack-stance.webp`,
                statuses: ["fullAttackStance"],
                flags: {
                  [SYS_ID]: {
                    stanceType: "fullAttack"
                  }
                }
              }
            ]);

            // ACT
            const manager = new ConditionManagerApplication(actor);
            const context = await manager._prepareContext({});

            // ASSERT - Stance should not appear in condition list
            const hasStance = context.conditionList.some(c => c.id === "fullAttackStance");
            assert.isFalse(hasStance, "Stance excluded from condition list");

            // But the effect should still exist on the actor
            const stanceEffect = actor.effects.find(e => e.statuses.has("fullAttackStance"));
            assert.exists(stanceEffect, "Stance effect still exists on actor");
          });

          it("should not count stance effects as active conditions", async () => {
            // ARRANGE - Add both a stance and a condition
            await actor.createEmbeddedDocuments("ActiveEffect", [
              {
                name: "Defense Stance",
                img: `systems/${SYS_ID}/assets/icons/defence-stance.webp`,
                statuses: ["defenseStance"]
              },
              {
                name: "Fatigued",
                img: `systems/${SYS_ID}/assets/icons/fatigued.webp`,
                statuses: ["fatigued"]
              }
            ]);

            // ACT
            const manager = new ConditionManagerApplication(actor);
            const context = await manager._prepareContext({});

            // ASSERT - Only non-stance condition should be marked active
            const fatigued = context.conditionList.find(c => c.id === "fatigued");
            const defense = context.conditionList.find(c => c.id === "defenseStance");

            assert.exists(fatigued, "Fatigued in list");
            assert.isTrue(fatigued.active, "Fatigued marked active");
            assert.notExists(defense, "Defense stance not in list");
          });
        });

        // #191
        describe("Changes it makes", () => {
          /** Tick the conditions in the window's checkboxes, as the multi-checkbox reports a change. */
          const tick = (manager, ids) => manager._onCheckboxChange({ target: { value: ids } });
          const holding = id => actor.effects.filter(e => e.statuses.has(id));

          it("should leave alone a status the window does not offer", async () => {
            await actor.createEmbeddedDocuments("ActiveEffect", [
              { name: "Module status", statuses: ["l5r4QuenchModuleStatus"] }
            ]);
            const manager = new ConditionManagerApplication(actor);
            await tick(manager, ["dazed"]);
            assert.lengthOf(holding("l5r4QuenchModuleStatus"), 1, "the other effect stays");
            assert.lengthOf(holding("dazed"), 1);
          });

          it("should add each of two conditions ticked quickly once", async () => {
            const manager = new ConditionManagerApplication(actor);
            await Promise.all([tick(manager, ["dazed"]), tick(manager, ["dazed", "prone"])]);
            assert.lengthOf(holding("dazed"), 1, "one Dazed");
            assert.lengthOf(holding("prone"), 1, "one Prone");
          });

          // #245: Guarded is held once per guard, so unticking it takes every copy off
          it("should take off every copy of a condition held twice when it is unticked", async () => {
            const guards = [
              await createTestPC({ name: "Condition manager: guard A" }),
              await createTestPC({ name: "Condition manager: guard B" })
            ];
            try {
              await actor.createEmbeddedDocuments(
                "ActiveEffect",
                guards.map(guard => ({
                  name: "Guarded",
                  statuses: ["guarded"],
                  origin: guard.uuid
                }))
              );
              assert.lengthOf(holding("guarded"), 2, "held from two guards");
              const manager = new ConditionManagerApplication(actor);
              await tick(manager, []);
              assert.lengthOf(holding("guarded"), 0, "both gone with one untick");
            } finally {
              for (const guard of guards) {
                await guard.delete();
              }
            }
          });

          it("should enable a disabled condition that is ticked, not add a second", async () => {
            await actor.createEmbeddedDocuments("ActiveEffect", [
              { name: "Stunned", statuses: ["stunned"], disabled: true }
            ]);
            const manager = new ConditionManagerApplication(actor);
            await tick(manager, ["stunned"]);
            assert.lengthOf(holding("stunned"), 1);
            assert.isFalse(holding("stunned")[0].disabled, "the effect is on");
          });
        });

        describe("Edge cases", () => {
          it("should handle disabled effects correctly", async () => {
            // ARRANGE - Create a disabled effect
            await actor.createEmbeddedDocuments("ActiveEffect", [
              {
                name: "Stunned",
                img: `systems/${SYS_ID}/assets/icons/stunned.webp`,
                statuses: ["stunned"],
                disabled: true
              }
            ]);

            // ACT
            const manager = new ConditionManagerApplication(actor);
            const context = await manager._prepareContext({});

            // ASSERT - Disabled effect should not be marked as active
            const stunned = context.conditionList.find(c => c.id === "stunned");
            assert.exists(stunned, "Stunned in list");
            assert.isFalse(stunned.active, "Disabled effect not marked active");
          });

          it("should handle actor with no effects", async () => {
            // ARRANGE - Ensure no effects
            assert.equal(actor.effects.size, 0, "No effects on actor");

            // ACT
            const manager = new ConditionManagerApplication(actor);
            const context = await manager._prepareContext({});

            // ASSERT - All conditions should be inactive
            const activeConditions = context.conditionList.filter(c => c.active);
            assert.equal(activeConditions.length, 0, "No active conditions");
          });

          it("should handle effect with multiple statuses", async () => {
            // ARRANGE - Create effect with multiple statuses (edge case)
            await actor.createEmbeddedDocuments("ActiveEffect", [
              {
                name: "Multiple Conditions",
                img: `systems/${SYS_ID}/assets/icons/dazed.webp`,
                statuses: ["dazed", "fatigued"]
              }
            ]);

            // ACT
            const manager = new ConditionManagerApplication(actor);
            const context = await manager._prepareContext({});

            // ASSERT - Both conditions should be marked active
            const dazed = context.conditionList.find(c => c.id === "dazed");
            const fatigued = context.conditionList.find(c => c.id === "fatigued");

            assert.isTrue(dazed.active, "Dazed marked active");
            assert.isTrue(fatigued.active, "Fatigued marked active");
          });
        });

        describe("Condition effects application", () => {
          it("should apply the Blinded roll penalties and Armor TN to actor data", async () => {
            // Ensure clean state
            assert.equal(actor.effects.size, 0, "No effects initially");

            // Create Blinded effect
            await actor.createEmbeddedDocuments("ActiveEffect", [
              {
                name: game.i18n.localize("l5r4.ui.statusEffects.blinded"),
                img: `systems/${SYS_ID}/assets/icons/blinded.webp`,
                statuses: ["blinded"],
                flags: { [SYS_ID]: { conditionId: "blinded" } }
              }
            ]);

            assert.isTrue(actor.statuses.has("blinded"), "Blinded is active");

            // Roll penalties: ranged -3k3, melee -1k1
            // game-rules/41_conditional_effects.md, p.89
            assert.deepInclude(checkEffects(actor, "attack", { range: "ranged" }), {
              roll: -3,
              keep: -3
            });
            assert.deepInclude(checkEffects(actor, "attack", { range: "melee" }), {
              roll: -1,
              keep: -1
            });

            // Base Armor TN Reflexes + 5, armor still adds (roadmap/STAGE-09 decision 3)
            // game-rules/41_conditional_effects.md, p.89
            assert.equal(
              actor.system.armorTn.current,
              actor.system.traits.ref + 5 + actor.system.armorTn.bonus,
              "Armor TN base replaced by Blinded (Reflexes + 5 + armor)"
            );
          });

          it("should restore Armor TN when Blinded is removed", async () => {
            // Remove the blinded effect
            const blinded = actor.effects.find(e => e.statuses?.has("blinded"));
            if (blinded) {
              await blinded.delete();
            }

            assert.isFalse(actor.statuses.has("blinded"), "Blinded removed from active conditions");
            assert.equal(
              actor.system.armorTn.current,
              actor.system.armorTn.base + actor.system.armorTn.bonus,
              "Armor TN restored to Reflexes × 5 + 5 plus armor"
            );
          });
        });
      });
    },
    { displayName: "L5R4: Condition manager" }
  );
}
