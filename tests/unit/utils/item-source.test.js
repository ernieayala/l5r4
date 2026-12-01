import { describe, expect, it } from "vitest";
import { SYS_ID } from "../../../module/config/constants.js";
import {
  migrateLegacyCostSource,
  toBowWeaponSystem,
  buildCopySource
} from "../../../module/utils/item-source.js";

// #233: a School copied from one character carries that character's grant records
describe("buildCopySource", () => {
  it("should drop the flags that describe the item on its last actor and keep the rest", () => {
    const source = {
      name: "Akodo Bushi",
      flags: {
        core: { sourceId: "Compendium.x" },
        [SYS_ID]: {
          grants: [{ uuid: "Compendium.y", rank: 1 }],
          grantedBy: "abc",
          waitingFor: ["Kenjutsu"],
          secondSchool: true,
          legacyCost: 2,
          migrationSchema: 3
        }
      }
    };
    expect(buildCopySource(source).flags).toEqual({
      core: { sourceId: "Compendium.x" },
      [SYS_ID]: { legacyCost: 2, migrationSchema: 3 }
    });
    expect(source.flags[SYS_ID].grants, "the dragged item's own data is left alone").toHaveLength(
      1
    );
  });

  it("should leave a source with no system flags as it is", () => {
    expect(buildCopySource({ name: "Tea Set" })).toEqual({ name: "Tea Set" });
  });
});

// #182: 3.2.1 charged a kata's or kiho's typed cost; a kiho at 0 was a monk's free School kiho
describe("migrateLegacyCostSource", () => {
  it("should move a kiho's cost into the legacyCost flag and make a cost of 0 a School kiho", () => {
    const free = { type: "kiho", system: { mastery: 2, cost: 0 }, flags: {} };
    migrateLegacyCostSource(free);
    expect(free.system).toEqual({ mastery: 2, schoolKiho: true });
    expect(free.flags[SYS_ID].legacyCost).toBe(0);
    const bought = { type: "kiho", system: { mastery: 2, cost: "3" } };
    migrateLegacyCostSource(bought);
    expect(bought.system.schoolKiho).toBe(false);
    expect(bought.flags[SYS_ID].legacyCost).toBe(3);
  });

  it("should keep a kiho's stored schoolKiho and a legacyCost flag already set", () => {
    const source = {
      type: "kiho",
      system: { cost: 0, schoolKiho: false },
      flags: { [SYS_ID]: { legacyCost: 4, other: 1 } }
    };
    migrateLegacyCostSource(source);
    expect(source.system.schoolKiho).toBe(false);
    expect(source.flags[SYS_ID]).toEqual({ legacyCost: 4, other: 1 });
  });

  it("should move a kata's cost and leave other types, and a source without a cost, alone", () => {
    const kata = { type: "kata", system: { cost: 3 } };
    migrateLegacyCostSource(kata);
    expect(kata.system).toEqual({});
    expect(kata.flags[SYS_ID].legacyCost).toBe(3);
    const advantage = { type: "advantage", system: { cost: 3 } };
    migrateLegacyCostSource(advantage);
    expect(advantage).toEqual({ type: "advantage", system: { cost: 3 } });
    const current = { type: "kiho", system: { schoolKiho: true }, flags: {} };
    migrateLegacyCostSource(current);
    expect(current).toEqual({ type: "kiho", system: { schoolKiho: true }, flags: {} });
  });
});

// #202, #229: the world migration and item creation turn a bow into this weapon
describe("toBowWeaponSystem", () => {
  it("should mark the weapon a bow, keep no damage dice, and keep the bow's own fields", () => {
    const system = {
      str: 3,
      range: 250,
      arrow: "armor",
      damageRoll: 2,
      damageKeep: 2,
      isBow: false
    };
    expect(toBowWeaponSystem(system)).toEqual({
      str: 3,
      range: 250,
      arrow: "armor",
      damageRoll: 2,
      damageKeep: 0,
      isBow: true,
      explodesOn: 10,
      associatedSkill: "",
      fallbackTrait: "ref"
    });
    expect(system.isBow, "the bow's own data is left alone").toBe(false);
  });

  // The defaults the 3.2.1 bow template gave
  it("should give an empty bow the old bow defaults", () => {
    expect(toBowWeaponSystem({})).toMatchObject({ str: 1, range: 100, arrow: "willow" });
  });
});
