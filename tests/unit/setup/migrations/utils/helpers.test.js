import { describe, expect, it } from "vitest";
import { getLoadMigration } from "../../../../../module/setup/migrations/utils/helpers.js";

// #235, Ernie's ruling: Force migration runs on the next load even while Run migrations is off
describe("getLoadMigration", () => {
  it("should run on the answering GM's load while Run migrations is on", () => {
    expect(
      getLoadMigration({ answering: true, runMigration: true, forceMigration: false })
    ).toEqual({
      force: false
    });
  });

  it("should force a run even while Run migrations is off", () => {
    expect(
      getLoadMigration({ answering: true, runMigration: false, forceMigration: true })
    ).toEqual({
      force: true
    });
  });

  it("should run nothing with both off, or on a client that is not the active GM's", () => {
    expect(
      getLoadMigration({ answering: true, runMigration: false, forceMigration: false })
    ).toBeNull();
    expect(
      getLoadMigration({ answering: false, runMigration: true, forceMigration: true })
    ).toBeNull();
  });
});
