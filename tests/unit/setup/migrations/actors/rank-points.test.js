import { describe, expect, it, vi } from "vitest";
import { migrateRankPoints } from "../../../../../module/setup/migrations/actors/rank-points.js";

// #195: a negative track stored with its rank rounded down is stored again with its rank rounded toward zero
// game-rules/45_status.md, p.95
describe("migrateRankPoints", () => {
  const ranks = (status = { rank: 1, points: 0 }) => ({
    honor: { rank: 4, points: 5 },
    glory: { rank: 1, points: 0 },
    status,
    shadowTaint: { rank: 0, points: 0 }
  });
  const migrate = async (system, type = "pc") => {
    const actor = { type, _source: { system }, update: vi.fn() };
    await migrateRankPoints(actor);
    return actor.update.mock.calls.map(([update]) => update);
  };

  it("should store Status -0.1 as rank 0, points -1, and -1.1 as rank -1, points -1", async () => {
    expect(await migrate(ranks({ rank: -1, points: 9 }))).toEqual([
      { "system.status": { rank: 0, points: -1 } }
    ]);
    expect(await migrate(ranks({ rank: -2, points: 9 }))).toEqual([
      { "system.status": { rank: -1, points: -1 } }
    ]);
  });

  it("should leave tracks already in that form, and NPCs, alone", async () => {
    expect(await migrate(ranks())).toEqual([]);
    expect(await migrate(ranks({ rank: -1, points: 0 }))).toEqual([]);
    expect(await migrate(ranks({ rank: 0, points: -9 }))).toEqual([]);
    expect(await migrate(ranks({ rank: -1, points: 9 }), "npc")).toEqual([]);
  });
});
