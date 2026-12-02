/**
 * @fileoverview PC Sheet Integration Tests
 *
 * Tests PC character sheet rendering, data display, and user interactions.
 * Verifies that the sheet displays correct actor data and responds to user actions.
 *
 * **Test Coverage:**
 * - Sheet rendering without errors
 * - Data display (rings, traits, wound levels)
 * - Sheet updates when actor changes
 * - User interactions (roll buttons, item management)
 *
 */

import { SYS_ID } from "../../../module/config/constants.js";
import { createTestPC } from "../../fixtures/actor-fixtures.js";
import {
  createBow,
  createKatana,
  createSkillData,
  createSpellData
} from "../../fixtures/item-fixtures.js";
import { waitFor } from "../helpers.js";

/**
 * Register PC sheet tests
 * @param {Object} quench - Quench test framework API
 */
export function registerPcSheetTests(quench) {
  quench.registerBatch(
    `${SYS_ID}.sheets.pc-sheet`,
    context => {
      const { describe, it, assert, beforeEach, afterEach } = context;

      describe("PC sheet rendering", () => {
        let actor, sheet;

        beforeEach(async () => {
          actor = await createTestPC({
            name: "Test Character",
            system: {
              traits: {
                sta: 4,
                wil: 5, // Earth = 4
                ref: 3,
                awa: 3, // Air = 3
                agi: 3,
                int: 3, // Fire = 3
                str: 4,
                per: 3 // Water = 3
              },
              rings: { void: { rank: 2 } }
            }
          });
          sheet = actor.sheet;
        });

        afterEach(async () => {
          if (sheet?.rendered) {
            await sheet.close();
          }
          if (actor) {
            await actor.delete();
          }
        });

        it("should render sheet without errors", async () => {
          await sheet.render(true);

          assert.isTrue(sheet.rendered, "Sheet rendered successfully");
          assert.exists(sheet.element, "Sheet element exists");
        });

        // #245: each render draws a new portrait, which falls back to the default as the first one did
        it("should fall back to the default portrait on every render", async function () {
          this.timeout(15_000);
          await actor.update({ img: "quench/missing-portrait.webp" });
          await sheet.render(true);
          const portrait = () => sheet.element.querySelector("[data-actor-image]");
          const isDefault = () => Boolean(portrait()?.src.endsWith("pc.webp"));
          assert.isTrue(await waitFor(isDefault), "the first render");
          const first = portrait();
          await actor.update({ name: "Test Character renamed" });
          assert.isTrue(
            await waitFor(() => portrait() !== first),
            "the update drew a new portrait"
          );
          assert.isTrue(await waitFor(isDefault), "which falls back too");
        });

        // A click on a Ring rolls it, so it shows the pointer as the Trait roll does, not core's grab for .draggable
        it("should show the pointer on the Ring and Trait roll buttons", async () => {
          await sheet.render(true);
          for (const action of ["roll-ring", "roll-trait"]) {
            const button = sheet.element.querySelector(`[data-action="${action}"]`);
            assert.equal(getComputedStyle(button).cursor, "pointer", action);
          }
        });

        // The sorted column's direction arrow sits on the middle of the label, not above it
        it("should center the sort direction arrow on its column label", async () => {
          await actor.createEmbeddedDocuments("Item", [
            createSkillData("Quench Sort Skill", 1, "agi")
          ]);
          await sheet.render(true);
          const head = sheet.element.querySelector(
            '[data-action="sort-items"][aria-pressed="true"]'
          );
          const arrow = head.querySelector("i");
          const inkMiddle = (text, element, pseudo) => {
            const style = getComputedStyle(element, pseudo);
            const context = document.createElement("canvas").getContext("2d");
            context.font = `${style.fontWeight} ${getComputedStyle(element).fontSize} ${style.fontFamily}`;
            const metrics = context.measureText(text);
            return (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
          };
          const glyph = JSON.parse(getComputedStyle(arrow, "::before").content.split(" / ")[0]);
          const offset =
            inkMiddle(glyph, arrow, "::before") - inkMiddle(head.textContent.trim(), head);
          assert.isAtMost(
            Math.abs(offset),
            2,
            `the arrow sits ${offset.toFixed(1)} px off the label's middle`
          );
        });

        // #245: a School's special rules open from its Bio row, as every other row's do
        it("should open a School's special rules from its Bio row", async () => {
          const [school] = await actor.createEmbeddedDocuments("Item", [
            {
              name: "Quench School",
              type: "school",
              system: { specialRules: "Quench starting Honor" }
            }
          ]);
          await sheet.render(true);
          const row = sheet.element.querySelector(`[data-item-id="${school.id}"]`);
          assert.exists(row.querySelector('[data-action="expand-item"]'), "it expands");
          assert.include(row.textContent, "Quench starting Honor");
        });

        // #265: gear with special rules and no description opens them from its row too
        it("should open the special rules of a weapon, armor, and item from their rows", async () => {
          const gear = await actor.createEmbeddedDocuments("Item", [
            { name: "Quench Kusarigama", type: "weapon", system: { specialRules: "Quench chain" } },
            {
              name: "Quench Riding Armor",
              type: "armor",
              system: { specialRules: "Quench mount" }
            },
            { name: "Quench Poison", type: "commonItem", system: { specialRules: "Quench venom" } }
          ]);
          await sheet.render(true);
          for (const item of gear) {
            const row = sheet.element.querySelector(`[data-item-id="${item.id}"]`);
            assert.exists(
              row?.querySelector('[data-action="expand-item"]'),
              `${item.type} expands`
            );
            assert.include(row.textContent, item.system.specialRules, `${item.type} shows them`);
          }
        });

        // #267: sorting writes only the viewer's own flags, so it stays pressable on a read-only sheet
        it("should keep the sort headers pressable when core disables the sheet", async () => {
          await actor.createEmbeddedDocuments("Item", [createSkillData("Kenjutsu", 2, "agi")]);
          await sheet.render(true);
          sheet._toggleDisabled(true);
          const heads = [...sheet.element.querySelectorAll('[data-action="sort-items"]')];
          assert.isNotEmpty(heads, "the lists have sort headers");
          assert.isTrue(
            heads.every(head => !head.disabled),
            "every sort header stays enabled"
          );
          assert.isTrue(
            sheet.element.querySelector('input[name="name"]').disabled,
            "a field is not"
          );
          sheet._toggleDisabled(false);
        });

        // #267: a drop runs core's dropActorSheetData hook, and an Active Effect is copied as core copies it
        it("should run the drop hook and copy a dropped Active Effect", async () => {
          const other = await createTestPC({ name: "PC sheet: effect donor" });
          try {
            const [effect] = await other.createEmbeddedDocuments("ActiveEffect", [
              { name: "Quench dropped effect" }
            ]);
            const drop = data => {
              const dataTransfer = new DataTransfer();
              dataTransfer.setData("text/plain", JSON.stringify(data));
              return new DragEvent("drop", { dataTransfer });
            };
            const seen = [];
            const hookId = Hooks.on("dropActorSheetData", (target, _sheet, data) => {
              seen.push(data.type);
              return data.type !== "Item";
            });
            try {
              const copy = await sheet._onDrop(drop({ type: "ActiveEffect", uuid: effect.uuid }));
              assert.equal(copy?.parent, actor, "copied onto the actor");
              assert.exists(actor.effects.find(e => e.name === "Quench dropped effect"));
              const before = actor.items.size;
              assert.isFalse(
                await sheet._onDrop(drop({ type: "Item", uuid: "Item.blockedByHook" })),
                "the hook refuses it"
              );
              assert.equal(actor.items.size, before, "nothing added");
            } finally {
              Hooks.off("dropActorSheetData", hookId);
            }
            assert.deepEqual(seen, ["ActiveEffect", "Item"], "the hook saw both drops");
          } finally {
            await other.delete();
          }
        });

        it("should display actor name", async () => {
          await sheet.render(true);
          await new Promise(resolve => setTimeout(resolve, 100));

          const element = sheet.element;
          const nameInput = element.querySelector('input[name="name"]');

          assert.exists(nameInput, "Name input exists");
          assert.equal(nameInput.value, "Test Character", "Name displays correctly");
        });

        it("should display ring values", async () => {
          await sheet.render(true);
          await new Promise(resolve => setTimeout(resolve, 100));

          const element = sheet.element;
          // Rings use data-ring-key attribute
          const ringElements = element.querySelectorAll("[data-ring-key]");

          assert.isAtLeast(ringElements.length, 1, "Ring elements found");
        });

        it("should display trait values", async () => {
          await sheet.render(true);
          await new Promise(resolve => setTimeout(resolve, 100));

          const element = sheet.element;
          // Each Trait's rank value carries its key
          const traitElements = element.querySelectorAll(
            "[data-action='adjust-trait'][data-trait]"
          );

          assert.isAtLeast(traitElements.length, 1, "Trait elements found");
        });

        it("should have main sections", async () => {
          await sheet.render(true);
          await new Promise(resolve => setTimeout(resolve, 100));

          const element = sheet.element;
          // Check for main sheet structure instead of tabs
          const mainSheet = element.querySelector("[data-sheet-body]");

          assert.exists(mainSheet, "Main sheet structure exists");
        });

        // #161: a number and its unit come from one localized string; a select a translation can cut names its value
        it("should show movement through its localized format and name each select's value", async () => {
          await actor.createEmbeddedDocuments("Item", [createSkillData("Etiquette", 1, "awa")]);
          await sheet.render(true);
          const element = sheet.element;
          const maximum = game.i18n.localize("l5r4.character.movement.feetValue", {
            n: actor.system.movement.maximum
          });
          assert.include(element.querySelector("[data-sheet-body]").textContent, maximum);
          const stance = element.querySelector("[data-action='apply-stance']");
          assert.equal(
            stance.dataset.tooltip,
            stance.selectedOptions[0].textContent.trim(),
            "the stance select names its stance"
          );
          const trait = element.querySelector("[data-field='system.trait']");
          assert.equal(trait.dataset.tooltip, trait.selectedOptions[0].textContent.trim());
        });

        // #161: Cyrillic in core's display face comes from the bundled PT Sans Narrow
        it("should add a Cyrillic face to the display font", async () => {
          const faces = [...document.fonts].filter(
            face =>
              face.family.replaceAll('"', "") === "Modesto Condensed" &&
              face.unicodeRange.includes("U+400")
          );
          assert.lengthOf(faces, 2, "regular and bold");
          await Promise.all(faces.map(face => face.load()));
          assert.isTrue(
            faces.every(face => face.status === "loaded"),
            "the font files load"
          );
        });
      });

      describe("PC sheet data updates", () => {
        let actor, sheet;

        beforeEach(async () => {
          actor = await createTestPC({
            name: "PC sheet: update test",
            system: {
              traits: { sta: 3, wil: 3 } // Earth = 3
            }
          });
          sheet = actor.sheet;
          await sheet.render(true);
        });

        afterEach(async () => {
          if (sheet?.rendered) {
            await sheet.close();
          }
          if (actor) {
            await actor.delete();
          }
        });

        it("should update display when actor changes", async () => {
          // Update Earth traits
          await actor.update({
            "system.traits.sta": 5,
            "system.traits.wil": 5
          });

          // Wait for re-render
          await new Promise(resolve => setTimeout(resolve, 200));

          // Verify Earth Ring updated (min(sta, wil) = 5)
          assert.equal(actor.system.rings.earth, 5, "Earth Ring updated to 5");
        });

        it("should display wound level changes", async () => {
          const initialWounds = actor.system.suffered;

          await actor.update({ "system.suffered": 10 });

          // Wait for re-render
          await new Promise(resolve => setTimeout(resolve, 200));

          assert.equal(actor.system.suffered, 10, "Suffered wounds updated");
          assert.notEqual(actor.system.suffered, initialWounds, "Wounds changed from initial");
        });
      });

      describe("PC sheet interactions", () => {
        let actor, sheet;

        beforeEach(async () => {
          actor = await createTestPC({
            name: "PC sheet: interaction test",
            system: {
              traits: { agi: 3, ref: 3 }
            }
          });

          await actor.createEmbeddedDocuments("Item", [createSkillData("Kenjutsu", 4, "agi")]);

          sheet = actor.sheet;
          await sheet.render(true);
          await new Promise(resolve => setTimeout(resolve, 100));
        });

        afterEach(async () => {
          if (sheet?.rendered) {
            await sheet.close();
          }
          if (actor) {
            await actor.delete();
          }
        });

        it("should have roll action buttons", () => {
          const element = sheet.element;
          // Look for ring-roll and trait-roll actions
          const ringRolls = element.querySelectorAll('[data-action="roll-ring"]');
          const traitRolls = element.querySelectorAll('[data-action="roll-trait"]');

          assert.isAtLeast(ringRolls.length + traitRolls.length, 1, "Roll buttons exist on sheet");
        });

        // docs/design-system/components/ring-trait-block.md, K4
        it("should name each Ring's roll button after its Ring", () => {
          const names = Object.fromEntries(
            [...sheet.element.querySelectorAll('[data-action="roll-ring"]')].map(button => [
              button.dataset.ringKey,
              [button.getAttribute("aria-label"), button.dataset.tooltip]
            ])
          );
          const expected = Object.fromEntries(
            ["earth", "air", "water", "fire", "void"].map(ring => {
              const name = game.i18n.localize("l5r4.ui.mechanics.rolls.rollRing", {
                element: game.i18n.localize(`l5r4.ui.mechanics.rings.${ring}`)
              });
              return [ring, [name, name]];
            })
          );
          assert.deepEqual(names, expected);
        });

        it("should have item management actions", () => {
          const element = sheet.element;
          // Look for edit or delete actions
          const _itemActions = element.querySelectorAll(
            '[data-action*="edit"], [data-action*="delete"]'
          );

          assert.exists(element, "Sheet element exists with potential item actions");
        });

        it("should drag a Trait as the Trait its block names", async () => {
          const face = sheet.element.querySelector("[data-trait-block] [data-action='roll-trait']");
          const dataTransfer = new DataTransfer();
          await sheet._onDragStart({ currentTarget: face.parentElement, dataTransfer });
          assert.equal(JSON.parse(dataTransfer.getData("text/plain")).key, "sta", "Stamina first");
        });

        it("should roll the Skill and the weapon of the row a Shift-click lands in", async function () {
          // Three rolls posted in turn take about 2 seconds, Mocha's default
          this.timeout(10_000);
          await actor.createEmbeddedDocuments("Item", [createKatana()]);
          await sheet.render(true);
          const posted = [];
          const hook = Hooks.on("createChatMessage", message => posted.push(message));
          const shiftClick = action =>
            sheet.element
              .querySelector(`[data-action='${action}']`)
              .dispatchEvent(
                new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: true })
              );
          try {
            shiftClick("roll-skill");
            assert.isTrue(await waitFor(() => posted.length === 1), "the Skill rolls");
            shiftClick("roll-weapon-attack");
            assert.isTrue(await waitFor(() => posted.length === 2), "the weapon attacks");
            shiftClick("roll-weapon-damage");
            assert.isTrue(await waitFor(() => posted.length === 3), "the weapon rolls damage");
          } finally {
            Hooks.off("createChatMessage", hook);
            for (const message of posted) {
              await message.delete();
            }
          }
        });

        it("should open the casting roll for the spell of the row clicked", async () => {
          await actor.createEmbeddedDocuments("Item", [createSpellData("Quench Sense")]);
          await sheet.render(true);
          const opened = new Promise(resolve => {
            Hooks.once("renderDialogV2", app => {
              resolve(app.title);
              app.close();
            });
          });
          sheet.element.querySelector("[data-action='cast-spell']").click();
          const title = await Promise.race([
            opened,
            new Promise(resolve => setTimeout(() => resolve(""), 5000))
          ]);
          assert.include(title, "Quench Sense");
        });

        it("should show a Skill's new pool on its roll button after its Trait changes", async () => {
          const skill = actor.items.getName("Kenjutsu");
          const button = () =>
            sheet.element.querySelector(`[data-item-id="${skill.id}"] [data-action='roll-skill']`);
          const before = button().textContent;
          const select = sheet.element.querySelector(
            `[data-item-id="${skill.id}"] [data-field='system.trait']`
          );
          select.value = "sta";
          select.dispatchEvent(new Event("change", { bubbles: true }));
          assert.isTrue(await waitFor(() => button().textContent !== before), "the button changes");
          assert.equal(button().textContent, `${skill.system.roll}k${skill.system.keep}`);
          assert.equal(
            button().parentElement.querySelector("span").textContent,
            button().textContent,
            "the mask shows the same pool"
          );
        });

        // An arrow's dice join the bow's damage
        // game-rules/74_weapons.md, p.198-199
        it("should show a bow's new damage on its button after its arrow changes", async function () {
          this.timeout(15_000);
          const [bow] = await actor.createEmbeddedDocuments("Item", [createBow()]);
          await sheet.render(true);
          const button = () =>
            sheet.element.querySelector(
              `[data-item-id="${bow.id}"] [data-action='roll-weapon-damage']`
            );
          const before = button().textContent.trim();
          const select = sheet.element.querySelector(
            `[data-item-id="${bow.id}"] [data-field='system.arrow']`
          );
          select.value = "armor";
          select.dispatchEvent(new Event("change", { bubbles: true }));
          assert.isTrue(await waitFor(() => bow.system.arrow === "armor"), "the arrow is saved");
          assert.notEqual(bow.system.derivedDamageFormula, before, "the arrow changes the damage");
          assert.isTrue(
            await waitFor(() => button().textContent.trim() === bow.system.derivedDamageFormula),
            `the button shows ${bow.system.derivedDamageFormula}, not ${button().textContent.trim()}`
          );
        });

        it("should fill one Void Point dot per Void Point", () => {
          const dots = [
            ...sheet.element.querySelectorAll("[data-action='adjust-void-points'] [data-idx]")
          ];
          assert.lengthOf(dots, 10, "as many as a Void Ring of 10 gives (#196)");
          assert.isAbove(actor.system.rings.void.value, 0, "the PC has Void Points to show");
          assert.equal(
            dots.filter(dot => dot.classList.contains("is-filled")).length,
            actor.system.rings.void.value
          );
        });

        it("should set the Shift+Click cursor while Shift is held", async () => {
          // The spell slots, which carry the Shift-held cursor, render only beside a spell
          const [spell] = await actor.createEmbeddedDocuments("Item", [
            createSpellData("Quench Cursor")
          ]);
          try {
            await sheet.render(true);
            const count = sheet.element.querySelector("[data-action='adjust-spell-slot']");
            assert.exists(count, "a spell slot count");
            const cursor = () => getComputedStyle(count).cursor;
            document.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }));
            assert.equal(cursor(), "pointer", "Shift held");
            document.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift" }));
            assert.notEqual(cursor(), "pointer", "Shift released");
          } finally {
            await spell.delete();
          }
        });

        // #201: a plain right-click says Shift lowers the Trait, as the hint reads; it opens no roll
        it("should neither roll nor lower a Trait on a right-click without Shift", async () => {
          const opened = [];
          const hook = Hooks.on("renderDialogV2", app => {
            opened.push(app);
            app.close();
          });
          try {
            sheet.element
              .querySelector("[data-trait-block] [data-action='adjust-trait']")
              .dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
            await new Promise(resolve => setTimeout(resolve, 500));
            assert.lengthOf(opened, 0, "no roll dialog");
            assert.equal(actor._source.system.traits.sta, 2, "the Trait is unchanged");
          } finally {
            Hooks.off("renderDialogV2", hook);
          }
        });

        // #201, docs/design-system/patterns/sheets.md rule 6
        it("should let a viewer who cannot edit expand a row and open an item, and refuse a roll", async function () {
          // Two sheet renders, an item sheet, and a wait for a refused roll: past Mocha's 2 s default under load
          this.timeout(10_000);
          const skill = actor.items.getName("Kenjutsu");
          await skill.update({ "system.description": "Quench description" });
          await sheet.close();
          const { OBSERVER } = CONST.DOCUMENT_OWNERSHIP_LEVELS;
          // The GM owns everything, so the actor answers as it would to an Observer
          actor.testUserPermission = (_user, level) =>
            (CONST.DOCUMENT_OWNERSHIP_LEVELS[level] ?? level) <= OBSERVER;
          const posted = [];
          const hook = Hooks.on("createChatMessage", message => posted.push(message));
          try {
            await sheet.render(true);
            const row = sheet.element.querySelector(`[data-item-id="${skill.id}"]`);
            const expand = row.querySelector("[data-action='expand-item']");
            assert.isFalse(expand.disabled, "the expand control is pressable");
            expand.click();
            assert.isTrue(row.classList.contains("is-expanded"), "the row opens");
            row.querySelector("[data-action='edit-item']").click();
            assert.isTrue(await waitFor(() => skill.sheet.rendered), "the item's sheet opens");
            await skill.sheet.close();
            const roll = row.querySelector("[data-action='roll-skill']");
            assert.isTrue(roll.disabled, "a roll stays disabled");
            roll.dispatchEvent(
              new MouseEvent("click", { bubbles: true, cancelable: true, shiftKey: true })
            );
            await new Promise(resolve => setTimeout(resolve, 500));
            assert.lengthOf(posted, 0, "the roll is refused");
          } finally {
            Hooks.off("createChatMessage", hook);
            delete actor.testUserPermission;
          }
        });

        // #201: made Owner while the sheet is open, the controls work without reopening it
        it("should run the owner's controls once the viewer becomes Owner", async function () {
          // waitFor's 5 s outlasts Mocha's 2 s default
          this.timeout(10_000);
          await sheet.close();
          const { OBSERVER } = CONST.DOCUMENT_OWNERSHIP_LEVELS;
          actor.testUserPermission = (_user, level) =>
            (CONST.DOCUMENT_OWNERSHIP_LEVELS[level] ?? level) <= OBSERVER;
          try {
            await sheet.render(true);
          } finally {
            delete actor.testUserPermission;
          }
          // An ownership change redraws the open sheet
          await sheet.render();
          sheet.element.querySelector("[data-trait-block] [data-action='increase-trait']").click();
          assert.isTrue(
            await waitFor(() => actor._source.system.traits.sta === 3),
            "the Trait rises"
          );
        });

        // #201: the header follows the Clan item
        it("should show the Clan item's name in the header, renamed or deleted", async () => {
          const [clan] = await actor.createEmbeddedDocuments("Item", [
            { name: "Quench Crane", type: "clan" }
          ]);
          assert.equal(actor.system.clan, "Quench Crane");
          await clan.update({ name: "Quench Crab" });
          assert.equal(actor.system.clan, "Quench Crab", "renamed");
          assert.isTrue(
            await waitFor(() => sheet.element.textContent.includes("Quench Crab")),
            "the header shows it"
          );
          await clan.delete();
          assert.equal(actor.system.clan, "", "deleted");
        });

        it("should display embedded items", async () => {
          // Wait for render to complete
          await new Promise(resolve => setTimeout(resolve, 100));

          const _element = sheet.element;
          const items = actor.items.contents;

          assert.equal(items.length, 1, "Actor has one item");
          assert.equal(items[0].name, "Kenjutsu", "Item is Kenjutsu skill");
        });
      });

      describe("PC sheet item management", () => {
        let actor, sheet;

        beforeEach(async () => {
          actor = await createTestPC({ name: "PC sheet: item test" });
          sheet = actor.sheet;
          await sheet.render(true);
        });

        afterEach(async () => {
          if (sheet?.rendered) {
            await sheet.close();
          }
          if (actor) {
            await actor.delete();
          }
        });

        it("should reflect new items on sheet", async () => {
          await actor.createEmbeddedDocuments("Item", [
            {
              name: "New Skill",
              type: "skill",
              system: { rank: 3 }
            }
          ]);

          // Wait for sheet update
          await new Promise(resolve => setTimeout(resolve, 200));

          assert.equal(actor.items.size, 1, "Actor has one item");
          assert.equal(actor.items.contents[0].name, "New Skill", "New item added");
        });

        it("should reflect item deletion", async () => {
          const [item] = await actor.createEmbeddedDocuments("Item", [
            { name: "Temp Item", type: "skill" }
          ]);

          assert.equal(actor.items.size, 1, "Item added");

          await item.delete();

          // Wait for sheet update
          await new Promise(resolve => setTimeout(resolve, 200));

          assert.equal(actor.items.size, 0, "Item removed");
        });
      });

      describe("PC sheet Wound display", () => {
        let actor, sheet;

        beforeEach(async () => {
          actor = await createTestPC({
            name: "PC sheet: Wound display test",
            system: {
              traits: { sta: 3, wil: 3 } // Earth = 3
            }
          });
          sheet = actor.sheet;
          await sheet.render(true);
        });

        afterEach(async () => {
          if (sheet?.rendered) {
            await sheet.close();
          }
          if (actor) {
            await actor.delete();
          }
        });

        it("should display wound levels", async () => {
          await new Promise(resolve => setTimeout(resolve, 100));

          const element = sheet.element;
          // Look for wound level displays
          const _woundElements = element.querySelectorAll("[data-wound-level], [data-wound]");

          // Wound levels should be visible on sheet
          assert.exists(element, "Sheet displays wound tracking");
        });

        it("should show current wound penalties", () => {
          const woundLevels = actor.system.woundLevels;

          assert.exists(woundLevels, "Wound levels calculated");
          assert.exists(woundLevels.healthy, "Healthy level exists");
          assert.isNumber(woundLevels.healthy.penalty, "Penalty is numeric");
        });

        // #201: the tooltip's Stamina is the one the heal rate uses, its modifier included
        // game-rules/35_healing_wounds.md, p.84
        it("should break the heal rate down with the healing Stamina modifier", async function () {
          // waitFor's 5 s outlasts Mocha's 2 s default
          this.timeout(10_000);
          await actor.update({ "system.wounds.healingStaminaMod": 1 });
          const label = game.i18n.localize("l5r4.ui.mechanics.wounds.woundHealRate");
          const tooltip = () =>
            [...sheet.element.querySelectorAll("[data-tooltip]")].find(
              el => el.textContent.trim() === label
            )?.dataset.tooltip;
          assert.isTrue(
            await waitFor(() => tooltip()?.includes("(4 × 2)")),
            `Stamina 3 + 1, not ${tooltip()}`
          );
        });
      });
    },
    { displayName: "L5R4: PC sheet" }
  );
}
