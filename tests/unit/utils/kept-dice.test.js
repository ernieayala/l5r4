import { describe, expect, it } from "vitest";
import {
  buildKeptResults,
  getKeepChoiceRefusal,
  getKeepableDice
} from "../../../module/utils/kept-dice.js";

/** Results as core's Die stores them after keeping the highest. */
const rolled = (values, keep) => {
  const kept = [...values]
    .map((value, index) => ({ value, index }))
    .sort((a, b) => b.value - a.value)
    .slice(0, keep)
    .map(d => d.index);
  return values.map((result, index) =>
    kept.includes(index) ? { result, active: true } : { result, active: false, discarded: true }
  );
};

const totalOf = results => results.filter(r => r.active).reduce((sum, r) => sum + r.result, 0);

// game-rules/23_roll_and_keep.md, p.75
describe("Book example: 4k2 rolling 3, 6, 7, and 9 (p.75)", () => {
  const results = rolled([3, 6, 7, 9], 2);

  it("should keep the 7 and 9 for 16, the usual choice", () => {
    expect(totalOf(results)).toBe(16);
    expect(
      getKeepableDice(results)
        .filter(d => d.kept)
        .map(d => d.result)
    ).toEqual([7, 9]);
  });

  it("should let the player keep the 3 and 6 instead, for 9", () => {
    expect(getKeepChoiceRefusal([0, 1], results)).toBe("");
    const chosen = buildKeptResults(results, [0, 1]);
    expect(totalOf(chosen)).toBe(9);
    expect(chosen.map(r => r.discarded)).toEqual([false, false, true, true]);
  });
});

describe("getKeepChoiceRefusal", () => {
  const results = rolled([3, 6, 7, 9], 2);

  it("should refuse more or fewer dice than the roll keeps", () => {
    expect(getKeepChoiceRefusal([0], results)).toBe("count");
    expect(getKeepChoiceRefusal([0, 1, 2], results)).toBe("count");
  });

  it("should refuse a die twice or a die the roll does not have", () => {
    expect(getKeepChoiceRefusal([1, 1], results)).toBe("die");
    expect(getKeepChoiceRefusal([0, 7], results)).toBe("die");
  });
});

// game-rules/26_special_dice_rules.md, p.77
// game-rules/58_skills_overview.md, p.133
describe("Exploded and re-rolled dice", () => {
  // An Emphasis re-rolled the 1 into a 4; the 10 exploded into 13 (one die)
  const results = [
    { result: 1, active: false, rerolled: true },
    { result: 13, active: true },
    { result: 5, active: false, discarded: true },
    { result: 4, active: true }
  ];

  it("should offer each exploded die as one die and never the re-rolled 1", () => {
    expect(getKeepableDice(results)).toEqual([
      { index: 1, result: 13, kept: true },
      { index: 2, result: 5, kept: false },
      { index: 3, result: 4, kept: true }
    ]);
    expect(getKeepChoiceRefusal([0, 2], results)).toBe("die");
  });

  it("should leave the re-rolled 1 out of the total", () => {
    const chosen = buildKeptResults(results, [2, 3]);
    expect(totalOf(chosen)).toBe(9);
    expect(chosen[0]).toEqual(results[0]);
  });
});
