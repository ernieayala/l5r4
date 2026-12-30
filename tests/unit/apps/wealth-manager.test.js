/** The Wealth window says why it can't use an amount (#304). */
import { beforeEach, describe, expect, test, vi } from "vitest";

vi.hoisted(() => {
  globalThis.foundry = {
    applications: {
      api: { ApplicationV2: class {}, HandlebarsApplicationMixin: Base => Base }
    }
  };
});

import WealthManager from "../../../module/apps/wealth-manager.js";

const event = { preventDefault() {} };
const warn = vi.fn();

beforeEach(() => {
  warn.mockReset();
  globalThis.ui = { notifications: { warn } };
  globalThis.game = { i18n: { localize: key => key } };
  globalThis.FormData = class {
    constructor(fields) {
      return new Map(Object.entries(fields));
    }
  };
});

describe.each(["add", "remove"])("Wealth manager: %s money", kind => {
  test.each(["", "0", "-2", "0.5", "2.7"])("should reject %j and say why", async typed => {
    const app = { element: { [`${kind}-amount`]: typed }, actor: { update: vi.fn() } };

    await WealthManager.DEFAULT_OPTIONS.actions[`${kind}-money`].call(app, event);

    expect(warn).toHaveBeenCalledWith("l5r4.apps.wealthManager.errors.invalidAmount");
    expect(app.actor.update).not.toHaveBeenCalled();
  });
});
