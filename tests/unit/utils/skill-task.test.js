import { describe, expect, it } from "vitest";
import { getCooperativeBonus, getTaskRollers } from "../../../module/utils/skill-task.js";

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
