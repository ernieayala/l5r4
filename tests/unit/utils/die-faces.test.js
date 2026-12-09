import { describe, expect, it } from "vitest";
import { buildFaceResults } from "../../../module/utils/die-faces.js";

const totalOf = results => results.filter(r => r.active).reduce((sum, r) => sum + r.result, 0);

// game-rules/26_special_dice_rules.md, p.77
describe("buildFaceResults", () => {
  it("should split a 10 that rolled a 3 into both faces, the 10 marked exploded", () => {
    const results = [{ result: 13, active: true, exploded: true, rolled: [10, 3] }];
    expect(buildFaceResults(results)).toEqual([
      { result: 10, active: true, exploded: true },
      { result: 3, active: true, exploded: false }
    ]);
  });

  it("should list every die's first roll, then every second roll, and so on", () => {
    const results = [
      { result: 13, active: false, discarded: true, exploded: true, rolled: [10, 3] },
      { result: 4, active: false, discarded: true },
      { result: 29, active: true, exploded: true, rolled: [10, 10, 9] }
    ];
    const faces = buildFaceResults(results);
    expect(faces.map(r => r.result)).toEqual([10, 4, 10, 3, 10, 9]);
    expect(faces.map(r => Boolean(r.exploded))).toEqual([true, false, true, false, true, false]);
  });

  it("should keep or drop each face with its die, so the total stays the same", () => {
    const results = [
      { result: 13, active: false, discarded: true, exploded: true, rolled: [10, 3] },
      { result: 29, active: true, exploded: true, rolled: [10, 10, 9] }
    ];
    const faces = buildFaceResults(results);
    expect(faces.filter(r => r.discarded).map(r => r.result)).toEqual([10, 3]);
    expect(totalOf(faces)).toBe(totalOf(results));
  });

  // game-rules/58_skills_overview.md, p.133
  it("should leave plain dice and an Emphasis's re-rolled 1 as they are", () => {
    const results = [
      { result: 1, active: false, rerolled: true },
      { result: 5, active: true }
    ];
    expect(buildFaceResults(results)).toEqual(results);
  });

  it("should leave the given results unchanged and take an empty list", () => {
    const results = [{ result: 13, active: true, exploded: true, rolled: [10, 3] }];
    buildFaceResults(results);
    expect(results).toEqual([{ result: 13, active: true, exploded: true, rolled: [10, 3] }]);
    expect(buildFaceResults([])).toEqual([]);
  });
});
