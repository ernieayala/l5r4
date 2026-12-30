/** The XP window says why it can't use an amount (#304). */
import { beforeEach, expect, test, vi } from "vitest";

vi.hoisted(() => {
  globalThis.foundry = {
    applications: {
      api: { ApplicationV2: class {}, HandlebarsApplicationMixin: Base => Base }
    }
  };
});

import XpManager from "../../../module/apps/xp-manager.js";

const event = { preventDefault() {} };
const warn = vi.fn();

beforeEach(() => {
  warn.mockReset();
  globalThis.ui = { notifications: { warn } };
  globalThis.game = { user: { isGM: true }, i18n: { localize: key => key } };
});

test.each(["", "0", "0.5", "2.7"])("should reject %j and say why", async typed => {
  const app = { element: { querySelector: () => ({ value: typed }) }, actor: { setFlag: vi.fn() } };

  await XpManager.DEFAULT_OPTIONS.actions["add-xp"].call(app, event);

  expect(warn).toHaveBeenCalledWith("l5r4.apps.xpManager.errors.invalidAmount");
  expect(app.actor.setFlag).not.toHaveBeenCalled();
});
