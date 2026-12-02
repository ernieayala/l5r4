import { describe, expect, it } from "vitest";
import { buildSubmitData } from "../../../module/utils/form-data.js";

// #266, #270: core refuses a blank name, which would fail every later edit on the sheet
describe("buildSubmitData", () => {
  it("should restore the stored name when the form sends a blank one", () => {
    expect(buildSubmitData({ name: "  ", "system.price.koku": 3 }, "Katana")).toEqual({
      name: "Katana",
      "system.price.koku": 3
    });
    expect(buildSubmitData({ name: null }, "Katana")).toEqual({ name: "Katana" });
  });

  it("should keep a name the form sends", () => {
    expect(buildSubmitData({ name: "Wakizashi" }, "Katana")).toEqual({ name: "Wakizashi" });
  });

  it("should add no name when the form sends none", () => {
    expect(buildSubmitData({ "system.price.koku": 3 }, "Katana")).toEqual({
      "system.price.koku": 3
    });
  });
});
