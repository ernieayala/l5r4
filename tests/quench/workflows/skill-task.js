/**
 * Batch `l5r4-enhanced.workflows.skill-task` (#276): the GM's Skill task card for a Cooperative Skill Roll, from the
 * token control's dialog to each participant's roll and the GM's corrections.
 * game-rules/30_skill_rolls_expanded.md, p.81
 * @see module/services/skill-task.js
 */

import { SYS_ID } from "../../../module/config/constants.js";
import {
  onGetSceneControlButtonsSkillTask,
  startSkillTask,
  startSkillTaskFromCanvas
} from "../../../module/services/skill-task.js";
import { askSkillTask } from "../../../module/services/skill-task-dialog.js";
import { rollAgainKeepBetter } from "../../../module/services/dice/check/chat-actions.js";
import { createTestPC } from "../../fixtures/actor-fixtures.js";
import { createSkillData } from "../../fixtures/item-fixtures.js";
import { answerCheckDialog, cleanTest, createDrawnToken, waitFor } from "../helpers.js";

/**
 * Register the Skill task batch.
 * @param {object} quench - The Quench API object
 */
export function registerSkillTaskTests(quench) {
  quench.registerBatch(
    `${SYS_ID}.workflows.skill-task`,
    context => {
      const { describe, it, assert, before, after } = context;
      const clean = cleanTest(assert);
      const created = [];
      const posted = [];
      let climbers;
      let hookId;

      before(async () => {
        // game-rules/30_skill_rolls_expanded.md, p.81
        // The highest Athletics among the roped samurai is 4
        climbers = [];
        for (const [name, rank] of [
          ["Skill task: Athletics 4", 4],
          ["Skill task: Athletics 2", 2],
          ["Skill task: Athletics 1", 1]
        ]) {
          const actor = await createTestPC({ name });
          await actor.createEmbeddedDocuments("Item", [createSkillData("Athletics", rank, "str")]);
          created.push(actor);
          climbers.push(actor);
        }
        hookId = Hooks.on("createChatMessage", message => posted.push(message));
      });

      after(async () => {
        Hooks.off("createChatMessage", hookId);
        for (const message of posted) {
          await message.delete().catch(() => null);
        }
        for (const actor of created) {
          await actor.delete();
        }
      });

      /** The card's state, read fresh. */
      const stateOf = card => game.messages.get(card.id).getFlag(SYS_ID, "flow").state;

      /** A button on the card as rendered now. */
      const buttonOf = async (card, selector) =>
        (await game.messages.get(card.id).renderHTML()).querySelector(selector);

      /**
       * Answer the next Skill task dialog as the GM fills it in: each field set and changed, so Post task enables, then
       * pressed.
       */
      const answerTaskDialog = values =>
        new Promise(resolve => {
          Hooks.once("renderDialogV2", app => {
            const form = app.element.querySelector("form");
            for (const [name, value] of Object.entries(values)) {
              form.elements[name].value = String(value);
              form.elements[name].dispatchEvent(new Event("change", { bubbles: true }));
            }
            app.element.querySelector('[data-action="ok"]').click();
            resolve();
          });
        });

      /** Press a participant's Roll button through the check dialog, and wait for the card to record it. */
      const rollFrom = async (card, side, values = {}) => {
        const recorded = stateOf(card).results.length;
        const answered = answerCheckDialog(values);
        (await buttonOf(card, `[data-flow-action='roll'][data-side='${side}']`)).click();
        const labels = await answered;
        assert.isTrue(
          await waitFor(() => stateOf(card).results.length > recorded),
          "the roll is recorded"
        );
        return labels;
      };

      describe("Starting a task", () => {
        it("should add a GM-only Skill task tool to the token controls", () => {
          const controls = { tokens: { tools: {} } };
          onGetSceneControlButtonsSkillTask(controls);
          const tool = controls.tokens.tools[`${SYS_ID}-skill-task`];
          assert.exists(tool);
          assert.equal(tool.visible, game.user.isGM);
          assert.equal(tool.title, "l5r4.ui.skillTask.start");
        });

        it(
          "should ask for the task for the selected tokens and post its card",
          clean(async function () {
            // Each token is drawn before it is selected
            this.timeout(20_000);
            const tokens = [];
            for (const actor of climbers) {
              tokens.push(
                await createDrawnToken({
                  actorId: actor.id,
                  name: actor.name,
                  x: 100 * tokens.length,
                  y: 0
                })
              );
            }
            try {
              canvas.tokens.releaseAll();
              for (const token of tokens) {
                token.object.control({ releaseOthers: false });
              }
              const answered = answerTaskDialog({
                skill: "Athletics",
                trait: "str",
                tn: 15,
                cooperative: "all"
              });
              const card = await startSkillTaskFromCanvas();
              await answered;
              const state = stateOf(card);
              // The card speaks as the GM, not as a selected token or the GM's character
              assert.equal(card.speaker.alias, game.user.name);
              assert.notOk(card.speaker.token);
              assert.notOk(card.speaker.actor);
              // Each selected token's own actor takes part, an unlinked token's included
              assert.deepEqual(
                state.participants,
                tokens.map(token => token.actor.uuid)
              );
              assert.include(state, {
                skill: "Athletics",
                trait: "str",
                tn: 15,
                cooperative: "all"
              });
              assert.equal(
                state.label,
                game.i18n.localize("l5r4.ui.skillTask.defaultName", { skill: "Athletics" })
              );
            } finally {
              canvas.tokens.releaseAll();
              await canvas.scene.deleteEmbeddedDocuments(
                "Token",
                tokens.map(token => token.id)
              );
            }
          })
        );

        it(
          "should wait to post until the task has its Skill, Trait, kind, and characters",
          clean(async () => {
            const refusals = [];
            const read = new Promise(resolve => {
              Hooks.once("renderDialogV2", app => {
                const form = app.element.querySelector("form");
                const submit = app.element.querySelector('[data-action="ok"]');
                const set = (name, value) => {
                  const input = form.elements[name];
                  if (input.type === "checkbox") {
                    input.checked = value;
                  } else {
                    input.value = value;
                  }
                  input.dispatchEvent(new Event("change", { bubbles: true }));
                  refusals.push(submit.disabled ? submit.dataset.tooltip : "");
                };
                set("skill", "Athletics");
                set("trait", "str");
                set("cooperative", "single");
                set("participant.1", false);
                set("participant.0", false);
                // A Cumulative task needs its total TN, and one character is enough (#277)
                set("cooperative", "none");
                set("cumulative", true);
                set("total", "30");
                set("participant.0", true);
                app.close();
                resolve();
              });
            });
            const asked = askSkillTask(climbers.slice(0, 2));
            await read;
            assert.isNull(await asked, "closing it posts nothing");
            const refusal = key => game.i18n.localize(`l5r4.ui.skillTask.${key}`);
            assert.deepEqual(refusals, [
              refusal("needTrait"),
              refusal("needKind"),
              "",
              refusal("needTwo"),
              refusal("needOne"),
              refusal("needKind"),
              refusal("needTotal"),
              refusal("needOne"),
              ""
            ]);
          })
        );
      });

      // game-rules/30_skill_rolls_expanded.md, p.81
      describe("Everyone rolls", () => {
        it(
          "should add the highest Rank to each roller below it and not to the highest",
          clean(async () => {
            const card = await startSkillTask({
              label: "",
              skill: "Athletics",
              trait: "str",
              tn: 15,
              cooperative: "all",
              participants: climbers
            });
            const bonusLabel = game.i18n.localize("l5r4.ui.skillTask.bonusHighest");
            assert.include(await rollFrom(card, 1), bonusLabel, "Athletics 2 is offered +4");
            assert.notInclude(
              await rollFrom(card, 0),
              bonusLabel,
              "Athletics 4 is offered nothing"
            );
            const [below, highest] = stateOf(card).results.map(r => game.messages.get(r.id));
            assert.deepInclude(
              below.system.modifiers.find(m => m.label === bonusLabel),
              { total: 4, enabled: true }
            );
            assert.notExists(highest.system.modifiers.find(m => m.label === bonusLabel));
            assert.notExists(
              await buttonOf(card, "[data-flow-action='roll'][data-side='0']"),
              "one roll each"
            );
            assert.exists(await buttonOf(card, "[data-flow-action='roll'][data-side='2']"));

            // A re-roll keeping the better takes the recorded roll's place
            const reroll = await rollAgainKeepBetter(below);
            assert.isTrue(
              await waitFor(() => stateOf(card).results.some(r => r.id === reroll.id)),
              "the re-roll replaces the recorded one"
            );

            // The GM closes the task; Redo opens it again for the last roll
            (await buttonOf(card, "[data-flow-gm='end']")).click();
            assert.isTrue(await waitFor(() => stateOf(card).closed));
            assert.notExists(
              await buttonOf(card, "[data-flow-action='roll']"),
              "closed: no Roll buttons"
            );
            (await buttonOf(card, "[data-flow-gm='redo']")).click();
            assert.isTrue(
              await waitFor(() => !stateOf(card).closed && stateOf(card).results.length === 1)
            );
            assert.exists(await buttonOf(card, "[data-flow-action='roll'][data-side='0']"));
          })
        );
      });

      // game-rules/30_skill_rolls_expanded.md, p.81
      describe("A single roller", () => {
        it(
          "should give the single roller the others' combined Ranks and no one else a button",
          clean(async () => {
            const card = await startSkillTask({
              label: "Raise the bridge",
              skill: "Athletics",
              trait: "str",
              tn: null,
              cooperative: "single",
              participants: climbers,
              roller: climbers[1]
            });
            assert.notExists(await buttonOf(card, "[data-flow-action='roll'][data-side='0']"));
            assert.notExists(await buttonOf(card, "[data-flow-action='roll'][data-side='2']"));
            const bonusLabel = game.i18n.localize("l5r4.ui.skillTask.bonusRanks");
            assert.include(await rollFrom(card, 1), bonusLabel);
            const roll = game.messages.get(stateOf(card).results[0].id);
            assert.deepInclude(
              roll.system.modifiers.find(m => m.label === bonusLabel),
              { total: 5 },
              "Athletics 4 and 1 help"
            );
            assert.include(
              game.messages.get(card.id).content,
              game.i18n.localize("l5r4.ui.skillTask.allRolled")
            );
          })
        );
      });

      // game-rules/30_skill_rolls_expanded.md, p.81
      describe("Cumulative tasks", () => {
        it(
          "should take each counted roll off the total, take the GM's changes, and stop once nothing remains",
          clean(async function () {
            this.timeout(20_000);
            const uniform = CONFIG.Dice.randomUniform;
            // Every d10 shows 9 [src: client/dice/terms/dice.mjs:412]: Strength 2 with Athletics 4 rolls 6k2, 18
            CONFIG.Dice.randomUniform = () => 0.15;
            const tokens = [];
            try {
              const card = await startSkillTask({
                label: "",
                skill: "Athletics",
                trait: "str",
                tn: 15,
                cooperative: "none",
                cumulative: { tn: 30 },
                participants: climbers.slice(0, 2)
              });
              const remaining = () =>
                stateOf(card).cumulative.tn +
                stateOf(card).cumulative.adjust -
                stateOf(card)
                  .results.filter(r => r.counts)
                  .reduce((sum, r) => sum + r.total, 0);
              await rollFrom(card, 0);
              assert.deepInclude(stateOf(card).results[0], { total: 18, counts: true });
              assert.equal(remaining(), 12);
              assert.exists(
                await buttonOf(card, "[data-flow-action='roll'][data-side='0']"),
                "a Cumulative task is rolled again"
              );
              assert.include(
                game.messages.get(card.id).content,
                game.i18n.localize("l5r4.ui.skillTask.remaining", { remaining: 12, total: 30 })
              );

              // The GM adds a flubbed roll back
              const adjusted = answerTaskDialog({ value: 5 });
              (await buttonOf(card, "[data-flow-gm='adjust']")).click();
              await adjusted;
              assert.isTrue(await waitFor(() => stateOf(card).cumulative.adjust === 5));
              assert.equal(remaining(), 17);

              // The GM adds a selected character and removes another
              tokens.push(
                await createDrawnToken({ actorId: climbers[2].id, name: climbers[2].name })
              );
              canvas.tokens.releaseAll();
              tokens[0].object.control();
              (await buttonOf(card, "[data-flow-gm='add']")).click();
              assert.isTrue(await waitFor(() => stateOf(card).participants.length === 3));
              assert.equal(stateOf(card).participants[2], tokens[0].actor.uuid);
              (await buttonOf(card, "[data-flow-gm='remove'][data-side='1']")).click();
              assert.isTrue(await waitFor(() => stateOf(card).removed.includes(1)));
              assert.notExists(await buttonOf(card, "[data-flow-action='roll'][data-side='1']"));

              // A roll below the TN of each roll does not count: 18 less 10 is 8, below 15
              await rollFrom(card, 2, { totalMod: -10 });
              assert.deepInclude(stateOf(card).results[1], { total: 8, counts: false });
              assert.equal(remaining(), 17);

              await rollFrom(card, 0);
              assert.isAtMost(remaining(), 0);
              assert.notExists(
                await buttonOf(card, "[data-flow-action='roll']"),
                "nothing remains"
              );
              assert.include(
                game.messages.get(card.id).content,
                game.i18n.localize("l5r4.ui.skillTask.complete")
              );

              // Redo takes the last roll back
              (await buttonOf(card, "[data-flow-gm='redo']")).click();
              assert.isTrue(await waitFor(() => stateOf(card).results.length === 2));
              assert.exists(await buttonOf(card, "[data-flow-action='roll'][data-side='0']"));
            } finally {
              CONFIG.Dice.randomUniform = uniform;
              canvas.tokens.releaseAll();
              await canvas.scene.deleteEmbeddedDocuments(
                "Token",
                tokens.map(token => token.id)
              );
            }
          })
        );
      });

      // game-rules/61_merchant_skills.md, p.143-144
      describe("Mastery bonus", () => {
        it(
          "should add Engineering 5's +5 to a roll made in a Cooperative task, from the pack's Skill",
          clean(async () => {
            const pack = game.packs.get(`${SYS_ID}.skills`);
            const index = await pack.getIndex();
            const source = await pack.getDocument(
              index.find(entry => entry.name === "Engineering")._id
            );
            const engineers = [];
            for (const rank of [5, 3]) {
              const actor = await createTestPC({ name: `Skill task: Engineering ${rank}` });
              const data = source.toObject();
              data.system.rank = rank;
              await actor.createEmbeddedDocuments("Item", [data]);
              created.push(actor);
              engineers.push(actor);
            }
            const card = await startSkillTask({
              label: "",
              skill: "Engineering",
              trait: "int",
              tn: null,
              cooperative: "all",
              participants: engineers
            });
            const rule = source.system.rules[0];
            await rollFrom(card, 0);
            await rollFrom(card, 1);
            const [master, apprentice] = stateOf(card).results.map(r => game.messages.get(r.id));
            assert.exists(
              master.system.modifiers.find(
                m => m.label === source.name && m.total === rule.total && m.enabled
              ),
              "Engineering 5 adds +5"
            );
            assert.notExists(
              apprentice.system.modifiers.find(
                m => m.total === rule.total && m.label === source.name
              ),
              "Engineering 3 does not"
            );

            // A Cumulative task's rolls count too
            const cumulative = await startSkillTask({
              label: "",
              skill: "Engineering",
              trait: "int",
              tn: null,
              cooperative: "none",
              cumulative: { tn: 200 },
              participants: [engineers[0]]
            });
            await rollFrom(cumulative, 0);
            const alone = game.messages.get(stateOf(cumulative).results[0].id);
            assert.exists(
              alone.system.modifiers.find(m => m.label === source.name && m.total === rule.total),
              "Engineering 5 adds +5 in a Cumulative task"
            );
          })
        );
      });
    },
    { displayName: "L5R4: Skill task" }
  );
}
