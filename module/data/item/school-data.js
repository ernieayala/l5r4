/**
 * @module data/item/school-data
 * @description The data model of the `school` Item subtype.
 */

import { SYS_ID } from "../../config/constants.js";
import { booleanField, numberField, stringField } from "../fields.js";
import CreationBonusData from "./creation-bonus-data.js";

/**
 * Data model for the `school` Item subtype. `rank` is a School Rank set by hand, for a character with Multiple
 * Schools; 0 follows the owner's Insight Rank, as a single School does (roadmap/STAGE-11 decision 2).
 * `shugenja` marks the School whose Rank a Spell Casting Roll adds. `kiho` is how many kiho a Monk School gives at
 * its first Rank, 0 for any other School; each later Rank gives two more (Stage 18 decision 19). `kihoAccess` is how
 * its student learns kiho, one of KIHO_ACCESS (module/utils/kiho.js); blank reads it from `kiho` and `shugenja`
 * (#159).
 * game-rules/49_improving_your_character.md, p.104-105
 * game-rules/29_types_of_rolls.md, p.80
 * game-rules/66_magic_and_spell_casting.md, p.163
 * game-rules/80_brotherhood_of_shinsei.md, p.231
 * game-rules/87_kiho.md, p.266
 */
export default class SchoolData extends CreationBonusData {
  /** @override */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      rank: numberField(0),
      shugenja: booleanField(false),
      kiho: numberField(0),
      kihoAccess: stringField()
    };
  }

  /**
   * The School Rank: the rank set by hand, else the owner's Insight Rank, else 1 for an unowned School. A School added
   * beside another (Multiple Schools) starts at Rank 1 at the Insight Rank in `flags.l5r4-enhanced.firstInsightRank`
   * and rises with each Insight Rank after; before it, the School Rank is 0 and nothing of the School is learned (#242).
   * game-rules/64_advantages.md, p.151
   * @type {number}
   */
  get schoolRank() {
    const insight = this.parent.actor?.system.insight?.rank;
    if (this.rank || !insight) {
      return this.rank || 1;
    }
    // Stored world data: a flag that is not a whole number is read as unset
    const first = this.parent.getFlag(SYS_ID, "firstInsightRank");
    return Number.isInteger(first) ? Math.max(0, insight - first + 1) : insight;
  }
}
