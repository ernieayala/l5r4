/**
 * @fileoverview Unit tests for type-coercion utilities
 *
 * Tests defensive type coercion functions that handle user input,
 * DOM data, and system properties safely with fallbacks.
 */

import { describe, it, expect } from "vitest";
import { toInt, getClamped, getStepped } from "../../../module/utils/type-coercion.js";

// #196: +1 never lowers a value, and the top is 10
describe("getStepped", () => {
  it("should step within the range and stop at its bounds", () => {
    expect(getStepped(9, 1, { min: 0, max: 10 })).toBe(10);
    expect(getStepped(10, 1, { min: 0, max: 10 })).toBe(10);
    expect(getStepped(1, -1, { min: 0, max: 10 })).toBe(0);
    expect(getStepped(0, -1, { min: 0, max: 10 })).toBe(0);
  });

  it("should never move a value past a bound the other way", () => {
    expect(getStepped(12, 1, { min: 0, max: 9 })).toBe(12);
    expect(getStepped(12, -1, { min: 0, max: 9 })).toBe(11);
    expect(getStepped(-2, -1, { min: 0, max: 9 })).toBe(-2);
  });
});

describe("toInt", () => {
  describe("Valid numeric inputs", () => {
    it("should convert integer to itself", () => {
      // ARRANGE
      const input = 42;

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(42);
    });

    it("should convert positive numeric string to integer", () => {
      // ARRANGE
      const input = "42";

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(42);
    });

    it("should convert negative numeric string to integer", () => {
      // ARRANGE
      const input = "-15";

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(-15);
    });

    it("should convert zero to zero", () => {
      // ARRANGE
      const input = 0;

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should convert string zero to zero", () => {
      // ARRANGE
      const input = "0";

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(0);
    });
  });

  describe("Whitespace handling", () => {
    it("should trim leading whitespace from string", () => {
      // ARRANGE
      const input = "  42";

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(42);
    });

    it("should trim trailing whitespace from string", () => {
      // ARRANGE
      const input = "42  ";

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(42);
    });

    it("should trim both leading and trailing whitespace", () => {
      // ARRANGE
      const input = "  42  ";

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(42);
    });
  });

  describe("Floating point handling", () => {
    it("should truncate floating point number to integer", () => {
      // ARRANGE
      const input = 42.7;

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(42);
    });

    it("should truncate floating point string to integer", () => {
      // ARRANGE
      const input = "42.7";

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(42);
    });
  });

  describe("Edge cases with fallback", () => {
    it("should return fallback for null", () => {
      // ARRANGE
      const input = null;
      const fallback = 0;

      // ACT
      const result = toInt(input, fallback);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should return fallback for undefined", () => {
      // ARRANGE
      const input = undefined;
      const fallback = 0;

      // ACT
      const result = toInt(input, fallback);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should return fallback for empty string", () => {
      // ARRANGE
      const input = "";
      const fallback = 0;

      // ACT
      const result = toInt(input, fallback);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should return fallback for whitespace-only string", () => {
      // ARRANGE
      const input = "   ";
      const fallback = 0;

      // ACT
      const result = toInt(input, fallback);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should return fallback for non-numeric string", () => {
      // ARRANGE
      const input = "abc";
      const fallback = 0;

      // ACT
      const result = toInt(input, fallback);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should return fallback for NaN", () => {
      // ARRANGE
      const input = NaN;
      const fallback = 0;

      // ACT
      const result = toInt(input, fallback);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should return fallback for symbol", () => {
      // ARRANGE
      const input = Symbol("test");
      const fallback = 0;

      // ACT
      const result = toInt(input, fallback);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should return fallback for object", () => {
      // ARRANGE
      const input = { value: 42 };
      const fallback = 0;

      // ACT
      const result = toInt(input, fallback);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should coerce single-element array to integer", () => {
      // ARRANGE
      const input = [42];
      const fallback = 0;

      // ACT
      const result = toInt(input, fallback);

      // ASSERT
      // JavaScript coerces [42] → "42" → 42
      expect(result).toBe(42);
    });
  });

  describe("Custom fallback values", () => {
    it("should use custom fallback when provided", () => {
      // ARRANGE
      const input = null;
      const fallback = 99;

      // ACT
      const result = toInt(input, fallback);

      // ASSERT
      expect(result).toBe(99);
    });

    it("should use custom negative fallback", () => {
      // ARRANGE
      const input = "invalid";
      const fallback = -1;

      // ACT
      const result = toInt(input, fallback);

      // ASSERT
      expect(result).toBe(-1);
    });

    it("should default to 0 when fallback not provided", () => {
      // ARRANGE
      const input = null;

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(0);
    });
  });

  describe("Special numeric values", () => {
    it("should handle Infinity as fallback", () => {
      // ARRANGE
      const input = Infinity;

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should handle -Infinity as fallback", () => {
      // ARRANGE
      const input = -Infinity;

      // ACT
      const result = toInt(input);

      // ASSERT
      expect(result).toBe(0);
    });
  });

  describe("Trait reading from _derived.traitsEff", () => {
    describe("Object trait format through toInt", () => {
      it("should return 0 when trait is object {rank: 2}", () => {
        // ARRANGE
        const traitObject = { rank: 2 };

        // ACT
        const result = toInt(traitObject);

        // ASSERT
        expect(result).toBe(0);
      });

      it("should return rank when accessing .rank property", () => {
        // ARRANGE
        const traitObject = { rank: 2 };

        // ACT
        const result = toInt(traitObject.rank);

        // ASSERT
        expect(result).toBe(2);
      });

      it("should return rank when using ?? fallback chain", () => {
        // ARRANGE
        const traitObject = { rank: 2 };

        // ACT
        const result = toInt(traitObject?.rank ?? traitObject);

        // ASSERT
        expect(result).toBe(2);
      });
    });

    describe("Simulated derived traitsEff format", () => {
      it("should read numeric value from traitsEff", () => {
        // ARRANGE - simulates sys._derived.traitsEff structure
        const sys = {
          _derived: {
            traitsEff: {
              ref: 2,
              sta: 3,
              agi: 4
            }
          }
        };

        // ACT
        const reflexes = toInt(sys._derived.traitsEff.ref);

        // ASSERT
        expect(reflexes).toBe(2);
      });

      it("should handle missing traitsEff gracefully", () => {
        // ARRANGE
        const sys = { _derived: {} };

        // ACT
        const reflexes = toInt(sys._derived.traitsEff?.ref);

        // ASSERT
        expect(reflexes).toBe(0);
      });

      it("should handle undefined _derived gracefully", () => {
        // ARRANGE
        const sys = {};

        // ACT
        const reflexes = toInt(sys._derived?.traitsEff?.ref);

        // ASSERT
        expect(reflexes).toBe(0);
      });
    });

    describe("Armor TN calculation simulation", () => {
      it("should calculate correct base TN from traitsEff", () => {
        // ARRANGE
        const sys = {
          _derived: { traitsEff: { ref: 2 } }
        };

        // ACT
        const reflexes = toInt(sys._derived.traitsEff.ref);
        const baseTN = reflexes * 5 + 5;

        // ASSERT
        expect(baseTN).toBe(15); // NOT 5
      });

      it("should get a wrong base TN when reading the trait object itself", () => {
        // ARRANGE - wrong approach (reading object)
        const sys = {
          traits: { ref: { rank: 2 } }
        };

        // ACT
        const reflexes = toInt(sys.traits?.ref); // BUG: returns 0
        const baseTN = reflexes * 5 + 5;

        // ASSERT
        expect(baseTN).toBe(5); // WRONG but demonstrates bug
      });
    });

    describe("Initiative calculation simulation", () => {
      it("should calculate correct initiative from traitsEff", () => {
        // ARRANGE
        const sys = {
          _derived: { traitsEff: { ref: 2 } },
          insight: { rank: 1 },
          initiative: { rollMod: 0, keepMod: 0 }
        };

        // ACT
        const ref = toInt(sys._derived.traitsEff.ref);
        const insightRank = toInt(sys.insight?.rank);
        const rollMod = toInt(sys.initiative.rollMod);
        const initiativeRoll = insightRank + ref + rollMod;

        // ASSERT
        expect(initiativeRoll).toBe(3); // 1 + 2 + 0
      });
    });
  });
});

describe("clamp", () => {
  describe("Value within range", () => {
    it("should return value when within range", () => {
      // ARRANGE
      const value = 5;
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(5);
    });

    it("should return min when value equals min", () => {
      // ARRANGE
      const value = 1;
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(1);
    });

    it("should return max when value equals max", () => {
      // ARRANGE
      const value = 10;
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(10);
    });
  });

  describe("Value outside range", () => {
    it("should clamp to min when value below min", () => {
      // ARRANGE
      const value = -5;
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(1);
    });

    it("should clamp to max when value above max", () => {
      // ARRANGE
      const value = 15;
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(10);
    });

    it("should clamp to 0 when value is 0 and range is 1-10", () => {
      // ARRANGE
      const value = 0;
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(1);
    });
  });

  describe("String coercion", () => {
    it("should coerce string values to numbers", () => {
      // ARRANGE
      const value = "5";
      const min = "1";
      const max = "10";

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(5);
    });

    it("should handle mixed string and number inputs", () => {
      // ARRANGE
      const value = "5";
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(5);
    });
  });

  describe("Negative ranges", () => {
    it("should handle negative ranges", () => {
      // ARRANGE
      const value = -5;
      const min = -10;
      const max = -1;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(-5);
    });

    it("should clamp to negative min", () => {
      // ARRANGE
      const value = -15;
      const min = -10;
      const max = -1;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(-10);
    });

    it("should clamp to negative max", () => {
      // ARRANGE
      const value = 5;
      const min = -10;
      const max = -1;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(-1);
    });
  });

  describe("Floating point values", () => {
    it("should handle floating point value", () => {
      // ARRANGE
      const value = 5.7;
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(5.7);
    });

    it("should handle floating point bounds", () => {
      // ARRANGE
      const value = 5.5;
      const min = 1.1;
      const max = 9.9;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(5.5);
    });
  });

  describe("Edge cases with invalid inputs", () => {
    it("should clamp null, coerced to 0, to min when min > 0", () => {
      // ARRANGE
      const value = null;
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      // Number(null) = 0, which is below min of 1, so clamped to 1
      expect(result).toBe(1);
    });

    it("should return 0 when value is undefined", () => {
      // ARRANGE
      const value = undefined;
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should return 0 when value is NaN", () => {
      // ARRANGE
      const value = NaN;
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should return 0 when min is NaN", () => {
      // ARRANGE
      const value = 5;
      const min = NaN;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should return 0 when max is NaN", () => {
      // ARRANGE
      const value = 5;
      const min = 1;
      const max = NaN;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should return 0 when all inputs are NaN", () => {
      // ARRANGE
      const value = NaN;
      const min = NaN;
      const max = NaN;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(0);
    });

    it("should return 0 for non-numeric string value", () => {
      // ARRANGE
      const value = "abc";
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(0);
    });
  });

  describe("Special numeric values", () => {
    it("should clamp Infinity to max", () => {
      // ARRANGE
      const value = Infinity;
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(10);
    });

    it("should clamp -Infinity to min", () => {
      // ARRANGE
      const value = -Infinity;
      const min = 1;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(1);
    });
  });

  describe("Zero-based ranges", () => {
    it("should handle 0 as minimum", () => {
      // ARRANGE
      const value = 5;
      const min = 0;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(5);
    });

    it("should clamp negative value to 0 minimum", () => {
      // ARRANGE
      const value = -5;
      const min = 0;
      const max = 10;

      // ACT
      const result = getClamped(value, min, max);

      // ASSERT
      expect(result).toBe(0);
    });
  });
});
