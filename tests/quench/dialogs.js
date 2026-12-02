import { SYS_ID } from "../../module/config/constants.js";
import { DIALOG_TEMPLATES } from "../../module/config/templates.js";
import { DIALOG_CLASS, askConfirm } from "../../module/services/dialog.js";
import { rollSkill } from "../../module/services/dice/rolls/skill-roll.js";
import { getUnifiedItemOptions } from "../../module/services/chat.js";
import { createTestPC } from "../fixtures/actor-fixtures.js";
import { createSkillData, createWeaponData } from "../fixtures/item-fixtures.js";
import { cleanTest } from "./helpers.js";

/** A window height well under the attack dialog's fields, as on a 1366×768 laptop or smaller. */
const SHORT_HEIGHT = 400;

/**
 * Wait for the next system dialog to render, shrink its window, let core's autofocus run, and measure where its
 * parts sit; then close it.
 * @returns {Promise<object>} The measurements
 */
function measureNextDialog() {
  return new Promise(resolve =>
    Hooks.once("renderDialogV2", async app => {
      app.setPosition({ height: SHORT_HEIGHT });
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      const frame = app.element.getBoundingClientRect();
      const fields = app.element.querySelector("form > div");
      const button = app.element.querySelector("form > footer button").getBoundingClientRect();
      const windowContent = app.element.querySelector("section");
      resolve({
        classes: [...app.element.classList],
        // How far the scrolling fields' right edge, where the scrollbar runs, sits inside the window's content box
        fieldsEdgeGap:
          windowContent.getBoundingClientRect().right - fields.getBoundingClientRect().right,
        fieldsOverflow: fields.scrollHeight - fields.clientHeight,
        fieldsScrollable: getComputedStyle(fields).overflowY,
        fieldsScrollTop: fields.scrollTop,
        windowScrollTop: windowContent.scrollTop,
        buttonInside: button.top >= frame.top && button.bottom <= frame.bottom
      });
      await app.close();
    })
  );
}

/**
 * Registers the `dialogs` batch: every dialog the system opens carries the l5r4-dialog class, and in a window shorter
 * than its fields the fields scroll, start at the top, and leave the footer button in view (#134,
 * docs/design-system/patterns/dialogs.md rule 8).
 * @param {object} quench  The Quench API object.
 */
export function registerDialogsTests(quench) {
  quench.registerBatch(
    `${SYS_ID}.dialogs`,
    context => {
      const { describe, it, afterEach, assert } = context;
      const clean = cleanTest(assert);
      const actors = [];

      afterEach(async () => {
        for (const actor of actors.splice(0)) {
          await actor.delete();
        }
      });

      describe("Long dialogs", () => {
        it(
          "should scroll an attack dialog's fields and keep Roll in view in a short window",
          clean(async function () {
            this.timeout(15_000);
            const actor = await createTestPC({ name: "Quench dialog attacker" });
            actors.push(actor);
            await actor.createEmbeddedDocuments("Item", [createSkillData("Kenjutsu", 3, "agi")]);
            const [katana] = await actor.createEmbeddedDocuments("Item", [
              createWeaponData("Quench Katana", 3, 2, { system: { associatedSkill: "Kenjutsu" } })
            ]);
            const measured = measureNextDialog();
            const roll = rollSkill({
              actor,
              rollType: "attack",
              weaponId: katana.id,
              skillName: "Kenjutsu",
              skillTrait: "agi",
              traitRank: 2,
              skillRank: 3
            });
            const result = await measured;
            assert.isNull(await roll, "closing the dialog cancels the roll");
            assert.include(result.classes, DIALOG_CLASS);
            assert.isAbove(result.fieldsOverflow, 0, "the fields are taller than the window");
            assert.equal(result.fieldsScrollable, "auto", "the fields scroll");
            assert.equal(result.fieldsScrollTop, 0, "opened at the top");
            assert.equal(result.windowScrollTop, 0, "the window itself does not scroll");
            assert.isTrue(result.buttonInside, "Roll stays inside the window");
            // The scrollbar runs along the window's edge, not inside its padding
            assert.isAtMost(result.fieldsEdgeGap, 1, "the scrolling area reaches the window edge");
          })
        );

        // The rows of a dialog with several fields are spaced as core spaces its forms, the same above the button
        it(
          "should space the Add item dialog's rows evenly, the button included",
          clean(async () => {
            const opened = new Promise(resolve => Hooks.once("renderDialogV2", resolve));
            const asked = getUnifiedItemOptions("skill");
            const app = await opened;
            try {
              const rows = ["itemName", "itemType"].map(
                name => app.element.querySelector(`[name="${name}"]`).parentElement
              );
              const button = app.element.querySelector("footer button");
              const gaps = [
                rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().bottom,
                button.getBoundingClientRect().top - rows[1].getBoundingClientRect().bottom
              ];
              assert.isAbove(gaps[0], 0, "the Name and Type rows do not touch");
              assert.closeTo(
                gaps[0],
                gaps[1],
                1,
                "the same gap between the rows as above the button"
              );
            } finally {
              await app.close();
            }
            assert.isNull(await asked, "closing adds nothing");
          })
        );

        // #236: the Pool line is the pool the roll would roll, for the attack's range and as choices change
        it(
          "should keep the Pool line the pool the dialog's choices would roll",
          clean(async function () {
            this.timeout(15_000);
            const actor = await createTestPC({ name: "Quench dialog pool" });
            actors.push(actor);
            await actor.createEmbeddedDocuments("Item", [createSkillData("Kenjutsu", 3, "agi")]);
            const [katana] = await actor.createEmbeddedDocuments("Item", [
              createWeaponData("Quench Katana", 3, 2, { system: { associatedSkill: "Kenjutsu" } })
            ]);
            // Blinded: -1k1 on a melee attack, -3k3 on a ranged one
            await actor.toggleStatusEffect("blinded", { active: true });
            await actor.update({ "system.rings.void.value": 1 });
            const agi = actor.system._derived.traitsEff.agi;
            const lines = new Promise(resolve =>
              Hooks.once("renderDialogV2", async app => {
                const line = () => app.element.querySelector("[data-check-pool]").textContent;
                const melee = line();
                const voidBox = app.element.querySelector("[name='void']");
                voidBox.checked = true;
                voidBox.dispatchEvent(new Event("change", { bubbles: true }));
                resolve({ melee, withVoid: line() });
                await app.close();
              })
            );
            const roll = rollSkill({
              actor,
              rollType: "attack",
              weaponId: katana.id,
              skillName: "Kenjutsu",
              skillTrait: "agi",
              traitRank: agi,
              skillRank: 3
            });
            const { melee, withVoid } = await lines;
            assert.isNull(await roll);
            assert.equal(melee, `${agi + 3 - 1}k${agi - 1}`, "only the melee penalty counts");
            assert.equal(withVoid, `${agi + 3}k${agi}`, "the Void Point's +1k1 shows at once");
          })
        );

        it(
          "should give a confirmation the system's dialog class",
          clean(async function () {
            // measureNextDialog waits two animation frames, which Chrome delays in an unfocused window
            this.timeout(15_000);
            const content = await foundry.applications.handlebars.renderTemplate(
              DIALOG_TEMPLATES.confirm,
              { question: "Quench", consequence: "Quench" }
            );
            const measured = measureNextDialog();
            const answer = askConfirm({
              window: { title: "l5r4.ui.common.roll" },
              content,
              rejectClose: false
            });
            const result = await measured;
            assert.isNull(await answer);
            assert.include(result.classes, DIALOG_CLASS);
            assert.isTrue(result.buttonInside);
          })
        );
      });
    },
    { displayName: "L5R4: Dialogs" }
  );
}
