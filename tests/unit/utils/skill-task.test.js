import { describe, expect, it } from "vitest";
import {
  getCooperativeBonus,
  getTaskRemaining,
  getTaskRollers,
  getWaitingSides,
  isCountedRoll
} from "../../../module/utils/skill-task.js";

describe("Participants waiting to roll", () => {
  const task = {
    cooperative: "all",
    roller: 0,
    participants: ["a", "b", "c"],
    removed: [],
    results: [{ side: 0, total: 20, counts: true }],
    cumulative: null,
    closed: false
  };

  it("should let each roll once in a single round, and none once the GM closes it", () => {
    expect(getWaitingSides(task)).toEqual([1, 2]);
    expect(getWaitingSides({ ...task, closed: true })).toEqual([]);
  });

  it("should leave out a participant the GM removed", () => {
    expect(getWaitingSides({ ...task, removed: [2] })).toEqual([1]);
  });

  it("should let everyone roll again in a Cumulative task until nothing remains", () => {
    const cumulative = { ...task, cumulative: { tn: 60, adjust: 0 } };
    expect(getWaitingSides(cumulative)).toEqual([0, 1, 2]);
    expect(getWaitingSides({ ...cumulative, cumulative: { tn: 20, adjust: 0 } })).toEqual([]);
  });

  it("should let only the single roller roll", () => {
    expect(getWaitingSides({ ...task, cooperative: "single", roller: 2, results: [] })).toEqual([
      2
    ]);
  });
});

// game-rules/30_skill_rolls_expanded.md, p.81
describe("Book example: a sculpture needing TN 60 (p.81)", () => {
  it("should leave 36 after a roll of 24", () => {
    const task = { cumulative: { tn: 60, adjust: 0 }, results: [{ total: 24, counts: true }] };
    expect(getTaskRemaining(task)).toBe(36);
  });
});

describe("Cumulative remainder", () => {
  it("should leave out a roll that missed its TN", () => {
    const task = {
      cumulative: { tn: 60, adjust: 0 },
      results: [
        { total: 24, counts: true },
        { total: 12, counts: false }
      ]
    };
    expect(getTaskRemaining(task)).toBe(36);
  });

  it("should add the GM's change, as a flubbed roll added back", () => {
    const task = { cumulative: { tn: 60, adjust: 8 }, results: [{ total: 24, counts: true }] };
    expect(getTaskRemaining(task)).toBe(44);
  });

  it("should reach 0 or less once the rolls meet the TN", () => {
    const task = {
      cumulative: { tn: 30, adjust: 0 },
      results: [
        { total: 18, counts: true },
        { total: 15, counts: true }
      ]
    };
    expect(getTaskRemaining(task)).toBe(-3);
  });

  // Ernie's ruling, #277: with no minimum, every roll counts
  it("should count a roll that met its TN or had none, never one that missed", () => {
    expect([true, null, false].map(isCountedRoll)).toEqual([true, true, false]);
  });
});

// game-rules/30_skill_rolls_expanded.md, p.81
describe("Book example: samurai roped together climbing (p.81)", () => {
  // The highest Athletics in the group is 4; the others have lower Ranks
  const task = { cooperative: "all", ranks: [4, 2, 1], roller: 0 };

  it("should give the others +4 and the samurai with Athletics 4 nothing", () => {
    expect([0, 1, 2].map(side => getCooperativeBonus(task, side))).toEqual([0, 4, 4]);
  });

  it("should have every samurai roll", () => {
    expect(getTaskRollers({ ...task, count: 3 })).toEqual([0, 1, 2]);
  });
});

describe("Cooperative bonus", () => {
  it("should add the other participants' combined Ranks to the single roller", () => {
    const task = { cooperative: "single", ranks: [3, 2, 1, 0], roller: 0 };
    expect(getCooperativeBonus(task, 0)).toBe(3);
    expect(getTaskRollers({ ...task, count: 4 })).toEqual([0]);
  });

  it("should count the roller's own Rank out wherever the roller stands", () => {
    expect(getCooperativeBonus({ cooperative: "single", ranks: [2, 5, 1], roller: 1 }, 1)).toBe(3);
  });

  // Ernie's ruling, #276: everyone at the highest Rank rolls without the bonus
  it("should give no bonus to participants tied at the highest Rank", () => {
    const task = { cooperative: "all", ranks: [3, 3, 1], roller: 0 };
    expect([0, 1, 2].map(side => getCooperativeBonus(task, side))).toEqual([0, 0, 3]);
  });

  it("should add nothing to a roll that is not cooperative", () => {
    expect(getCooperativeBonus({ cooperative: "none", ranks: [1, 4], roller: 0 }, 0)).toBe(0);
  });
});
