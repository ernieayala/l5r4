import { describe, expect, it } from "vitest";
import { isAnsweringClient } from "../../../module/utils/gm-client.js";

// #82
describe("isAnsweringClient", () => {
  const self = { id: "b", userId: "gm", startedAt: 100 };
  const timing = { now: 1000, ttl: 25 };

  it("should answer alone", () => {
    expect(isAnsweringClient(self, [], timing)).toBe(true);
  });

  it("should leave it to a client that started earlier and was heard from lately", () => {
    const earlier = { id: "a", userId: "gm", startedAt: 50, seen: 990 };
    expect(isAnsweringClient(self, [earlier], timing)).toBe(false);
  });

  it("should answer for a client that started later", () => {
    const later = { id: "c", userId: "gm", startedAt: 200, seen: 990 };
    expect(isAnsweringClient(self, [later], timing)).toBe(true);
  });

  it("should answer once an earlier client has not been heard from within the ttl", () => {
    const quiet = { id: "a", userId: "gm", startedAt: 50, seen: 900 };
    expect(isAnsweringClient(self, [quiet], timing)).toBe(true);
  });

  it("should give a tie to the lower socket id", () => {
    const lower = { id: "a", userId: "gm", startedAt: 100, seen: 990 };
    const higher = { id: "c", userId: "gm", startedAt: 100, seen: 990 };
    expect(isAnsweringClient(self, [lower], timing)).toBe(false);
    expect(isAnsweringClient(self, [higher], timing)).toBe(true);
  });

  // #231: core sends a GM query only to the active GM, so another GM user's earlier client does not take it
  it("should not leave it to an earlier client of another GM user", () => {
    const assistant = { id: "a", userId: "assistant", startedAt: 50, seen: 990 };
    expect(isAnsweringClient(self, [assistant], timing)).toBe(true);
  });
});
