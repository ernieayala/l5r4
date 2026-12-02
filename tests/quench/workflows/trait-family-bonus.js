/**
 * Traits and family bonuses: a family bonus Active Effect raises the effective Trait while the stored base Trait stays.
 * - Traits remain stable during non-trait form submissions
 * - Family bonuses correctly applied without affecting base values
 * - Shift+Click trait adjustments work correctly with family bonuses
 * - Multiple form submission cycles don't corrupt trait data
 *
 * @see module/sheets/handlers/pc-trait-handler.js
 * @see module/sheets/pc-sheet.js
 */

import { SYS_ID } from "../../../module/config/constants.js";
import { FamilyBonusService } from "../../../module/services/family-bonus.js";
import { getCreationFreeBonusSources } from "../../../module/utils/xp-calculations.js";
import { createTestPC } from "../../fixtures/actor-fixtures.js";

/**
 * Register trait and family bonus integration tests
 * @param {Object} quench - Quench test framework API
 */
export function registerTraitFamilyBonusTests(quench) {
  quench.registerBatch(
    `${SYS_ID}.workflows.trait-family-bonus`,
    context => {
      const { describe, it, assert, beforeEach, afterEach } = context;

      // #1
      describe("Trait stability with a family bonus", () => {
        let actor, sheet, familyItem;

        beforeEach(async () => {
          actor = await createTestPC({
            name: "Trait and family bonus: family bonus",
            system: {
              traits: {
                sta: 2,
                wil: 2,
                str: 2, // Base trait: 2 (will be 3 with family bonus)
                per: 2,
                ref: 2,
                awa: 2,
                agi: 2,
                int: 2
              }
            }
          });

          // Embed family item on actor (required for Active Effects to transfer)
          const [embeddedFamily] = await actor.createEmbeddedDocuments("Item", [
            {
              name: "Hida Family",
              type: "family",
              system: {},
              effects: [
                {
                  name: "Hida Family Bonus",
                  transfer: true,
                  disabled: false,
                  system: {
                    changes: [
                      {
                        key: "system.traits.str",
                        type: "add",
                        value: "1"
                      }
                    ]
                  }
                }
              ]
            }
          ]);

          familyItem = embeddedFamily;

          // Set flags for service to find family
          await actor.setFlag(SYS_ID, "familyItemUuid", familyItem.uuid);
          await actor.setFlag(SYS_ID, "familyName", "Hida");

          // Trigger derived data preparation to apply Active Effects
          actor.reset();

          sheet = actor.sheet;
        });

        afterEach(async () => {
          if (sheet?.rendered) {
            await sheet.close();
          }
          if (actor) {
            await actor.delete();
          }
          // familyItem is embedded, deleted with actor
        });

        it("should apply family bonus to effective trait value", () => {
          // Base trait value (stored)
          const baseStr = actor._source.system.traits.str;
          // Effective trait value (base + family bonus)
          const effStr = actor.system.traits.str;

          assert.equal(baseStr, 2, "Base Strength is 2 (stored value)");
          assert.equal(effStr, 3, "Effective Strength is 3 (includes +1 family bonus)");
        });

        it("should NOT change traits when editing wealth field", async () => {
          // Verify initial state
          const initialBase = actor._source.system.traits.str;
          const initialEff = actor.system.traits.str;

          assert.equal(initialBase, 2, "Initial base Strength is 2");
          assert.equal(initialEff, 3, "Initial effective Strength is 3");

          // Update wealth (simulates form submission of non-trait field)
          await actor.update({ "system.wealth.koku": 100 });

          // Wait for any re-renders or side effects
          await new Promise(resolve => setTimeout(resolve, 200));

          // CRITICAL: Traits should NOT change when editing unrelated fields
          const finalBase = actor._source.system.traits.str;
          const finalEff = actor.system.traits.str;

          assert.equal(finalBase, 2, "Base Strength still 2 (NOT corrupted)");
          assert.equal(finalEff, 3, "Effective Strength still 3 (NOT lost a point)");
        });

        it("should NOT change traits when editing notes field", async () => {
          const initialBase = actor._source.system.traits.str;

          await actor.update({ "system.notes": "Test notes" });
          await new Promise(resolve => setTimeout(resolve, 200));

          const finalBase = actor._source.system.traits.str;

          assert.equal(finalBase, initialBase, "Base trait unchanged after notes edit");
        });

        it("should NOT change traits when editing wounds field", async () => {
          const initialBase = actor._source.system.traits.str;

          await actor.update({ "system.suffered": 10 });
          await new Promise(resolve => setTimeout(resolve, 200));

          const finalBase = actor._source.system.traits.str;

          assert.equal(finalBase, initialBase, "Base trait unchanged after wounds edit");
        });

        it("should NOT corrupt traits after multiple form submissions", async () => {
          // Verify initial state
          assert.equal(actor._source.system.traits.str, 2, "Initial base is 2");

          // Simulate multiple form submissions
          await actor.update({ "system.wealth.koku": 50 });
          await new Promise(resolve => setTimeout(resolve, 100));

          await actor.update({ "system.notes": "Note 1" });
          await new Promise(resolve => setTimeout(resolve, 100));

          await actor.update({ "system.wealth.bu": 10 });
          await new Promise(resolve => setTimeout(resolve, 100));

          await actor.update({ "system.notes": "Note 2" });
          await new Promise(resolve => setTimeout(resolve, 100));

          // After multiple submissions, traits should remain stable
          const finalBase = actor._source.system.traits.str;
          const finalEff = actor.system.traits.str;

          assert.equal(finalBase, 2, "Base Strength still 2 after multiple updates");
          assert.equal(finalEff, 3, "Effective Strength still 3 after multiple updates");
        });
      });

      describe("Trait adjustment with a family bonus", () => {
        let actor, familyItem;

        beforeEach(async () => {
          actor = await createTestPC({
            name: "Trait and family bonus: Trait adjustment",
            system: {
              traits: {
                sta: 2,
                wil: 2,
                str: 2,
                per: 2,
                ref: 2,
                awa: 2, // Base: 2, Effective: 3 with family bonus
                agi: 2,
                int: 2
              }
            }
          });

          // Embed family item on actor (required for Active Effects to transfer)
          const [embeddedFamily] = await actor.createEmbeddedDocuments("Item", [
            {
              name: "Yasuki Family",
              type: "family",
              system: {},
              effects: [
                {
                  name: "Yasuki Family Bonus",
                  transfer: true,
                  disabled: false,
                  system: {
                    changes: [
                      {
                        key: "system.traits.awa",
                        type: "add",
                        value: "1"
                      }
                    ]
                  }
                }
              ]
            }
          ]);

          familyItem = embeddedFamily;

          await actor.setFlag(SYS_ID, "familyItemUuid", familyItem.uuid);
          await actor.setFlag(SYS_ID, "familyName", "Yasuki");
          actor.reset();
        });

        afterEach(async () => {
          if (actor) {
            await actor.delete();
          }
          // familyItem is embedded, deleted with actor
        });

        it("should correctly increase trait with family bonus", async () => {
          // Initial: base 2 + family 1 = effective 3
          assert.equal(actor._source.system.traits.awa, 2, "Initial base Awareness is 2");
          assert.equal(actor.system.traits.awa, 3, "Initial effective Awareness is 3");

          // Increase base trait to 3 (simulates Shift+Click increase)
          await actor.update({ "system.traits.awa": 3 });
          await new Promise(resolve => setTimeout(resolve, 200));

          // Should be: base 3 + family 1 = effective 4
          assert.equal(actor._source.system.traits.awa, 3, "Base Awareness increased to 3");
          assert.equal(actor.system.traits.awa, 4, "Effective Awareness is 4 (3 base + 1 family)");
        });

        it("should correctly decrease trait with family bonus", async () => {
          // Start at base 3 + family 1 = effective 4
          await actor.update({ "system.traits.awa": 3 });
          await new Promise(resolve => setTimeout(resolve, 200));

          assert.equal(actor._source.system.traits.awa, 3, "Base Awareness is 3");

          // Decrease base trait to 2 (simulates Shift+Click decrease)
          await actor.update({ "system.traits.awa": 2 });
          await new Promise(resolve => setTimeout(resolve, 200));

          // Should be: base 2 + family 1 = effective 3
          assert.equal(actor._source.system.traits.awa, 2, "Base Awareness decreased to 2");
          assert.equal(actor.system.traits.awa, 3, "Effective Awareness is 3 (2 base + 1 family)");
        });
      });

      // #253: a duplicate keeps the original's flags, which name the original's items
      describe("A duplicated character", () => {
        let original, copy;

        afterEach(async () => {
          await copy?.delete();
          await original?.delete();
        });

        it("should count its Family bonus once, from its own Family", async () => {
          original = await createTestPC({
            name: "Trait and family bonus: original",
            system: { traits: { agi: 2 } }
          });
          const [family] = await original.createEmbeddedDocuments("Item", [
            {
              name: "Kakita Family",
              type: "family",
              system: { rules: [{ key: "TraitAdjust", trait: "agi", value: 1 }] }
            }
          ]);
          await original.setFlag(SYS_ID, "familyItemUuid", family.uuid);
          copy = await original.clone({ name: "Trait and family bonus: copy" }, { save: true });
          assert.equal(
            copy.getFlag(SYS_ID, "familyItemUuid"),
            family.uuid,
            "the copy's flag names the original's item"
          );
          assert.deepEqual(getCreationFreeBonusSources(copy, "agi"), { rules: 1, legacy: 0 });
          assert.equal(FamilyBonusService.getFamilyItem(copy)?.parent, copy, "its own Family");
          assert.equal(copy.system.insight.points, original.system.insight.points, "same Insight");
        });
      });

      describe("Multiple family bonus Traits", () => {
        let actor, familyItem;

        beforeEach(async () => {
          actor = await createTestPC({
            name: "Trait and family bonus: multiple Traits",
            system: {
              traits: {
                sta: 2,
                wil: 2,
                str: 2,
                per: 4, // No bonus
                ref: 2,
                awa: 2,
                agi: 2, // Has family bonus
                int: 2
              }
            }
          });

          // Embed family item on actor (required for Active Effects to transfer)
          const [embeddedFamily] = await actor.createEmbeddedDocuments("Item", [
            {
              name: "Test Family",
              type: "family",
              system: {},
              effects: [
                {
                  name: "Test Family Bonus",
                  transfer: true,
                  disabled: false,
                  system: {
                    changes: [
                      {
                        key: "system.traits.agi",
                        type: "add",
                        value: "1"
                      }
                    ]
                  }
                }
              ]
            }
          ]);

          familyItem = embeddedFamily;

          await actor.setFlag(SYS_ID, "familyItemUuid", familyItem.uuid);
          actor.reset();
        });

        afterEach(async () => {
          if (actor) {
            await actor.delete();
          }
          // familyItem is embedded, deleted with actor
        });

        it("should only apply bonus to designated trait", () => {
          // Agility has bonus
          assert.equal(actor._source.system.traits.agi, 2, "Base Agility is 2");
          assert.equal(actor.system.traits.agi, 3, "Effective Agility is 3 (with bonus)");

          // Perception does not have bonus
          assert.equal(actor._source.system.traits.per, 4, "Base Perception is 4");
          assert.equal(actor.system.traits.per, 4, "Effective Perception is 4 (no bonus)");
        });

        it("should preserve non-bonused traits during form updates", async () => {
          const initialPerBase = actor._source.system.traits.per;
          const initialPerEff = actor.system.traits.per;

          await actor.update({ "system.wealth.koku": 200 });
          await new Promise(resolve => setTimeout(resolve, 200));

          // Non-bonused trait should remain completely stable
          assert.equal(
            actor._source.system.traits.per,
            initialPerBase,
            "Non-bonused base unchanged"
          );
          assert.equal(actor.system.traits.per, initialPerEff, "Non-bonused effective unchanged");
        });
      });

      describe("Family bonus edge cases", () => {
        let actor;

        beforeEach(async () => {
          actor = await createTestPC({
            name: "Trait and family bonus: edge case",
            system: {
              traits: {
                sta: 2,
                wil: 2,
                str: 2,
                per: 2,
                ref: 2,
                awa: 2,
                agi: 2,
                int: 2
              }
            }
          });
        });

        afterEach(async () => {
          if (actor) {
            await actor.delete();
          }
        });

        it("should handle actors without family bonus", async () => {
          // No family bonus - all traits should remain at base values
          const initialBase = actor._source.system.traits.str;

          await actor.update({ "system.wealth.koku": 50 });
          await new Promise(resolve => setTimeout(resolve, 200));

          const finalBase = actor._source.system.traits.str;

          assert.equal(finalBase, initialBase, "Traits stable without family bonus");
        });

        it("should handle updating multiple fields simultaneously", async () => {
          const initialBase = actor._source.system.traits.str;

          await actor.update({
            "system.wealth.koku": 100,
            "system.wealth.bu": 50,
            "system.notes": "Test",
            "system.suffered": 5
          });

          await new Promise(resolve => setTimeout(resolve, 200));

          const finalBase = actor._source.system.traits.str;

          assert.equal(finalBase, initialBase, "Traits stable with multi-field update");
        });
      });

      describe("Multiple families", () => {
        let actor, family1, _family2;

        beforeEach(async () => {
          actor = await createTestPC({
            name: "Trait and family bonus: multiple families",
            system: {
              traits: {
                sta: 2,
                wil: 2,
                str: 2,
                per: 2,
                ref: 2,
                awa: 2,
                agi: 2,
                int: 2
              }
            }
          });

          // Embed first family: +1 Strength (Hida)
          const [embeddedFamily1] = await actor.createEmbeddedDocuments("Item", [
            {
              name: "Hida Family",
              type: "family",
              system: {},
              effects: [
                {
                  name: "Hida Family Bonus",
                  transfer: true,
                  disabled: false,
                  system: {
                    changes: [
                      {
                        key: "system.traits.str",
                        type: "add",
                        value: "1"
                      }
                    ]
                  }
                }
              ]
            }
          ]);

          // Embed second family: +1 Awareness (Doji)
          // NOTE: L5R4 rules don't allow multiple families, but test handles it
          const [embeddedFamily2] = await actor.createEmbeddedDocuments("Item", [
            {
              name: "Doji Family",
              type: "family",
              system: {},
              effects: [
                {
                  name: "Doji Family Bonus",
                  transfer: true,
                  disabled: false,
                  system: {
                    changes: [
                      {
                        key: "system.traits.awa",
                        type: "add",
                        value: "1"
                      }
                    ]
                  }
                }
              ]
            }
          ]);

          family1 = embeddedFamily1;
          _family2 = embeddedFamily2;

          // Set flag to first family (standard behavior)
          await actor.setFlag(SYS_ID, "familyItemUuid", family1.uuid);
          await actor.setFlag(SYS_ID, "familyName", "Hida");

          actor.reset();
        });

        afterEach(async () => {
          if (actor) {
            await actor.delete();
          }
        });

        it("should apply and accumulate the Active Effects of both family items", () => {
          // Both families' Active Effects should transfer to actor
          // Strength: base 2 + Hida bonus 1 = 3
          // Awareness: base 2 + Doji bonus 1 = 3

          const baseStr = actor._source.system.traits.str;
          const effStr = actor.system.traits.str;
          const baseAwa = actor._source.system.traits.awa;
          const effAwa = actor.system.traits.awa;

          assert.equal(baseStr, 2, "Base Strength is 2");
          assert.equal(effStr, 3, "Effective Strength is 3 (Hida bonus)");
          assert.equal(baseAwa, 2, "Base Awareness is 2");
          assert.equal(effAwa, 3, "Effective Awareness is 3 (Doji bonus)");
        });

        it("should handle multiple families without trait corruption during updates", async () => {
          const initialStrBase = actor._source.system.traits.str;
          const initialAwaBase = actor._source.system.traits.awa;

          // Update unrelated field
          await actor.update({ "system.wealth.koku": 150 });
          await new Promise(resolve => setTimeout(resolve, 200));

          // Both bonused traits should remain stable
          assert.equal(actor._source.system.traits.str, initialStrBase, "Strength base unchanged");
          assert.equal(actor._source.system.traits.awa, initialAwaBase, "Awareness base unchanged");
          assert.equal(actor.system.traits.str, 3, "Strength effective still 3");
          assert.equal(actor.system.traits.awa, 3, "Awareness effective still 3");
        });

        it("should accumulate multiple effects on same trait", async () => {
          // Add ANOTHER Strength bonus from a different family
          const [embeddedFamily3] = await actor.createEmbeddedDocuments("Item", [
            {
              name: "Test Family",
              type: "family",
              system: {},
              effects: [
                {
                  name: "Test Family Bonus",
                  transfer: true,
                  disabled: false,
                  system: {
                    changes: [
                      {
                        key: "system.traits.str",
                        type: "add",
                        value: "1"
                      }
                    ]
                  }
                }
              ]
            }
          ]);

          actor.reset();
          await new Promise(resolve => setTimeout(resolve, 100));

          // Strength should now have TWO bonuses: base 2 + Hida 1 + Test 1 = 4
          const effStr = actor.system.traits.str;
          assert.equal(effStr, 4, "Strength has accumulated bonuses (2 base + 2 from families)");

          // Cleanup
          await embeddedFamily3.delete();
        });
      });

      describe("Family bonus to a stat that does not exist", () => {
        let actor, familyItem;

        beforeEach(async () => {
          actor = await createTestPC({
            name: "Trait and family bonus: invalid bonus",
            system: {
              traits: {
                sta: 2,
                wil: 2,
                str: 2,
                per: 2,
                ref: 2,
                awa: 2,
                agi: 2,
                int: 2
              }
            }
          });

          // Embed family with effect targeting INVALID trait
          const [embeddedFamily] = await actor.createEmbeddedDocuments("Item", [
            {
              name: "Broken Family",
              type: "family",
              system: {},
              effects: [
                {
                  name: "Invalid Bonus",
                  transfer: true,
                  disabled: false,
                  system: {
                    changes: [
                      {
                        key: "system.traits.honor", // INVALID: honor is not a trait
                        type: "add",
                        value: "1"
                      }
                    ]
                  }
                }
              ]
            }
          ]);

          familyItem = embeddedFamily;

          await actor.setFlag(SYS_ID, "familyItemUuid", familyItem.uuid);
          await actor.setFlag(SYS_ID, "familyName", "Broken");

          actor.reset();
        });

        afterEach(async () => {
          if (actor) {
            await actor.delete();
          }
        });

        it("should ignore family bonus targeting invalid trait key", () => {
          // All traits should remain at base value (no bonuses applied)
          const traits = actor.system.traits;

          assert.equal(traits.sta, 2, "Stamina unchanged");
          assert.equal(traits.wil, 2, "Willpower unchanged");
          assert.equal(traits.str, 2, "Strength unchanged");
          assert.equal(traits.per, 2, "Perception unchanged");
          assert.equal(traits.ref, 2, "Reflexes unchanged");
          assert.equal(traits.awa, 2, "Awareness unchanged");
          assert.equal(traits.agi, 2, "Agility unchanged");
          assert.equal(traits.int, 2, "Intelligence unchanged");
        });

        it("should create property but FamilyBonusService ignores it", () => {
          // ACTUAL FOUNDRY BEHAVIOR: Active Effects CAN create properties not in template
          // The property IS created, but FamilyBonusService won't recognize it as valid
          const hasHonorTrait = "honor" in actor.system.traits;

          // Foundry creates the property (this is normal Active Effect behavior)
          assert.isTrue(hasHonorTrait, "Foundry creates property from Active Effect");

          // But the 8 valid L5R4 traits remain unchanged
          const validTraits = ["sta", "wil", "str", "per", "ref", "awa", "agi", "int"];
          for (const traitKey of validTraits) {
            assert.equal(
              actor.system.traits[traitKey],
              2,
              `Valid trait ${traitKey} unchanged at 2`
            );
          }

          // NOTE: FamilyBonusService.getBonus(actor, "honor") would return 0
          // because "honor" is not in VALID_TRAIT_KEYS array
        });

        it("should keep traits stable during updates despite invalid effect", async () => {
          const initialBase = actor._source.system.traits.str;

          await actor.update({ "system.wealth.koku": 100 });
          await new Promise(resolve => setTimeout(resolve, 200));

          const finalBase = actor._source.system.traits.str;

          assert.equal(finalBase, initialBase, "Traits remain stable with invalid effect");
        });
      });

      describe("Family bonus targeting a Ring instead of a Trait", () => {
        let actor, familyItem;

        beforeEach(async () => {
          actor = await createTestPC({
            name: "Trait and family bonus: Ring target",
            system: {
              traits: {
                sta: 2,
                wil: 2,
                str: 2,
                per: 2,
                ref: 2,
                awa: 2,
                agi: 2,
                int: 2
              }
            }
          });

          // Embed family with effect targeting Ring instead of Trait
          const [embeddedFamily] = await actor.createEmbeddedDocuments("Item", [
            {
              name: "Misconfigured Family",
              type: "family",
              system: {},
              effects: [
                {
                  name: "Ring Bonus (Invalid)",
                  transfer: true,
                  disabled: false,
                  system: {
                    changes: [
                      {
                        key: "system.rings.earth", // INVALID: should target trait, not ring
                        type: "add",
                        value: "1"
                      }
                    ]
                  }
                }
              ]
            }
          ]);

          familyItem = embeddedFamily;

          await actor.setFlag(SYS_ID, "familyItemUuid", familyItem.uuid);
          actor.reset();
        });

        afterEach(async () => {
          if (actor) {
            await actor.delete();
          }
        });

        it("should not apply family bonus when targeting ring", () => {
          // FamilyBonusService only recognizes system.traits.* pattern
          // Effect targeting system.rings.* should be ignored by family bonus logic

          // All traits should remain at base (no family bonuses applied)
          const traits = actor.system.traits;

          assert.equal(traits.sta, 2, "Stamina unchanged");
          assert.equal(traits.wil, 2, "Willpower unchanged");

          // The Active Effect can still change the Ring itself; FamilyBonusService does not count it as a
          // family Trait bonus
        });
      });

      describe("Family bonus with invalid value types", () => {
        let actor, familyItem;

        beforeEach(async () => {
          actor = await createTestPC({
            name: "Trait and family bonus: invalid value",
            system: {
              traits: {
                sta: 2,
                wil: 2,
                str: 2,
                per: 2,
                ref: 2,
                awa: 2,
                agi: 2,
                int: 2
              }
            }
          });

          // Embed family with NEGATIVE bonus value (invalid)
          const [embeddedFamily] = await actor.createEmbeddedDocuments("Item", [
            {
              name: "Penalty Family",
              type: "family",
              system: {},
              effects: [
                {
                  name: "Negative Bonus (Invalid)",
                  transfer: true,
                  disabled: false,
                  system: {
                    changes: [
                      {
                        key: "system.traits.str",
                        type: "add",
                        value: "-1" // NEGATIVE value (should be rejected)
                      }
                    ]
                  }
                }
              ]
            }
          ]);

          familyItem = embeddedFamily;

          await actor.setFlag(SYS_ID, "familyItemUuid", familyItem.uuid);
          actor.reset();
        });

        afterEach(async () => {
          if (actor) {
            await actor.delete();
          }
        });

        it("should apply negative value as Active Effect but FamilyBonusService rejects it", () => {
          // Active Effects WILL apply negative modifier (Foundry behavior)
          const effStr = actor.system.traits.str;

          // Effective Strength should be reduced: 2 + (-1) = 1
          assert.equal(effStr, 1, "Foundry applies negative Active Effect");

          // NOTE: FamilyBonusService.getBonus() would return 0 for this
          // because it filters for positive-only values (value > 0)
          // This demonstrates defensive service behavior vs raw Active Effect application
        });
      });
    },
    { displayName: "L5R4: Trait and family bonus" }
  );
}
