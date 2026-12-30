# Changelog

All changes to this project are documented here.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)  
Versioning: [Semantic Versioning](https://semver.org/spec/v2.0.0.html)

---

## [Unreleased]

### Fixed

- The Wealth and XP windows say why an amount can't be used, and no longer cut fractions off.

## [4.1.0] - 2026-12-09

4.1.0 lets a player choose which dice to keep, adds Cooperative and Cumulative Skill Rolls, and fixes 3D dice and Full Defense. It needs Foundry VTT 14. Page numbers are the Core Rulebook's printed pages.

### Upgrading from 4.0.5

- Saved characters and items stay as they are; nothing is converted.
- A character's Engineering or Sailing Skill from before 4.1.0 does not add its Rank 5 bonus to Skill tasks. Drag the Skill from the compendium again and set its rank and Emphases, or add the bonus by hand in the roll dialog.

### Added

- **Choose kept dice.** A roll's chat card has a button that changes which of its dice count, for the player who rolled and the GM. The highest are still kept by default. A new card with the new total takes the first one's place in a duel, grapple, Fear test, or contest, and choosing again undoes it (p.75) (#275)
- **Skill tasks.** The GM selects tokens and presses Skill task in the token controls to post a card that each character rolls from (p.81):
  - Cooperative: one character rolls and adds the others' Skill Ranks, or everyone rolls and those below the highest Rank add it (#276)
  - Cumulative: each roll comes off a large TN until nothing remains, with an optional TN each roll must meet to count. The GM can change what remains and take back the last roll (#277)
  - The Engineering and Sailing Skills in the compendium add +5 to these rolls at Rank 5 (pp.143-144)

### Fixed

- With Dice So Nice!, the 3D dice show each face an exploded die rolled, a 10 and then a 3 where chat shows 13 (p.77) (#283)
- Leaving the Full Defense Stance ends its Armor TN bonus, so another stance no longer stacks on it outside combat (p.84) (#284)
- A request card from a Check link shows the GM as its speaker, not the GM's selected token

## [4.0.5] - 2026-12-03

4.0.5 ships the system in English only and installs on any Foundry VTT 14 build.

### Changed

- The system installs on any Foundry VTT 14 build, not only 14.370 and later

### Translations

- The system ships in English only. The German, Spanish, French, Brazilian Portuguese, and Russian translations come back as fluent speakers review them; CONTRIBUTING.md explains how to help (#278)

## [4.0.4] - 2026-12-02

4.0.4 fixes the item sheet's Name field and translates the text added since 4.0.0. It needs the same Foundry VTT 14.370 or later.

### Fixed

- Clearing an item's Name field keeps the old name, and later edits on the item sheet save (#270)
- Actor sheets lose two "no permission" warnings that could never show: Foundry already refuses a drop on a sheet the user cannot edit (#272)

### Translations

- German, Spanish, French, Brazilian Portuguese, and Russian translate the 185 strings added in 4.0.1 through 4.0.3. These are machine translations that use each language's existing game terms; native speakers, please review them (#271)

## [4.0.3] - 2026-12-02

4.0.3 fixes what a second code review after 4.0.2 found. It needs the same Foundry VTT 14.370 or later. Page numbers are the Core Rulebook's printed pages.

### Upgrading from 4.0.2

- Back up the world, then open it as a GM. Import Data of a 3.2.1 export now runs the 4.0.0 conversions (#261). Force migration keeps the NPC Initiative, status effect rules, and item rules a GM changed after the first migration (#262).
- A second School at School Rank 0 no longer grants items or kiho access (p.151) (#255). Items it granted before 4.0.3 stay on the character: delete them by hand if the character has not begun that School.

### Fixed

Rolls and combat:

- A player's Fear link posts a working Fear card through the GM, and the GM's Roll for the rest can be re-rolled or Honor-rolled (#250)
- The GM's Reroll Initiative for a connected player's character that marked a Void Point clears the old Initiative and sends the player the card (#251)
- A contest or grapple whose other side was deleted warns or ends instead of failing (#252)
- A weapon row's attack pool counts the weapon's rules, rules for its default range (melee, or ranged for a bow), and a Lost character's Taint Rank, so it matches the roll (#256)
- An attack with no TN leaves the TN out of its maneuver cost line, and a Grapple hit with no target says how to go on (#257)
- A carried weapon's Cost and OpponentModifier rules apply (#259)

Characters and XP:

- A duplicated character counts its Family and School Trait bonus once in XP prices and Insight (#253)
- A Ronin Path's Trait Benefit counts as a creation bonus in XP prices and Insight (pp.234-235) (#254)
- An item two givers grant is not copied twice, and removing one giver keeps it (#255)
- An open XP manager refreshes when XP changes elsewhere, and changing Little Truths reloads so every pool label reads it (#264)

Players and the GM:

- A GM with two windows open converts an imported document once (#263)
- An Observer can sort a character's lists (#267)

Sheets, windows, and cards:

- Rule summaries word open choices, selectors, condition levels, and unlabelled prerequisites instead of showing placeholders or JSON (#258)
- Weapon, armor, and item rows show their special rules (#265)
- Clearing a character's Name field keeps the old name, and later edits save (#266)
- Dropping an Active Effect on a character sheet copies it, and core's `dropActorSheetData` hook runs for every drop (#267)
- `ACTIVE_EFFECTS.md` says Dazed leaves damage rolls out and which TraitAdjust conditions the Rules tab flags (#260)

## [4.0.2] - 2026-12-01

4.0.2 fixes what a code review after 4.0.1 and play at the table found. It needs the same Foundry VTT 14.370 or later. Page numbers are the Core Rulebook's printed pages.

### Upgrading from 4.0.1

- Back up the world, then open it as a GM. World Actors and Items saved before their first migration now get every migration step, as do the overrides of unlinked tokens (#234). "Force migration" now runs even while "Run migrations on startup" is off, and it skips steps that must run only once (#235).
- A School added beside another from now on stops the other Schools at their School Rank and starts at Rank 1 at the next Insight Rank (p.151) (#242). A second School added before 4.0.2 keeps following the Insight Rank: set its rank, and the first School's, on the School items.
- An NPC in formula wound mode no longer scales its Wound Ranks by a custom maximum left from manual mode, so its ranks are the ones its sheet shows (p.82) (#244).

### Fixed

Rolls and combat:

- Skill, spell, and weapon labels and the roll dialog's Pool line show the pool the roll rolls, and the Pool line follows the dialog's choices (#236)
- An Unskilled attack keeps the maneuvers picked and says the Raises go unpaid, and an attack with no TN lists its maneuvers instead of failing them (p.80) (#237)
- Undo keeps Dead while the Wounds left still kill; a Void Point spent past the Round's limit warns the spender; a duel re-roll after Redo says it came too late; Guard and Knockdown wait for a GM instead of half-applying (pp.78, 82, 87) (#239)
- A GM putting a connected player's character in Full Defense posts the Full Defense card for the player to roll (p.84) (#240)
- An NPC's Void Point marked for Initiative is spent for +10 (p.78) (#243)
- A Wounds rule's Wounds per rank also adds to a manual-mode NPC's Wound Ranks (#246)

Characters and XP:

- A School copied from another character grants its items on the new one (#233)
- Changing the Disadvantage XP cap rebuilds the XP history, and the GM always sees the cap control (pp.102-103) (#241)

Players and the GM:

- Only the active GM's clients answer requests, so an Assistant GM who joined first no longer stops them (#231)
- The GM's Allow question names the level of the effect asked for (#238)

Sheets, windows, and cards:

- Sheet number fields show the stored value with what rules and effects add beside it, so a save never stores an effect's bonus (#232)
- Void Point dots redraw on every open copy of the sheet (#243)
- The wound, armor, and combat configurations and the condition manager fit their fields; long dialogs scroll at the window edge; the Add item dialog spaces its rows
- The Ring roll shows the pointer, and the sorted column's arrow sits centered on its label
- Rule summaries say a rule's conditions in words ("when Kenjutsu 3 or higher, with a Kenjutsu weapon") and set formulas apart from the "k"; a School's row in Bio opens to its special rules; the portrait fallback lasts across re-renders; unticking a condition held twice removes both (#245)
- `ACTIVE_EFFECTS.md` names `system.wounds.mod` as the healing rate (#246)

## [4.0.1] - 2026-12-01

4.0.1 fixes what play and code reviews found in 4.0.0 and adds translations of the 4.0.0 text. It needs the same Foundry VTT 14.370 or later. Page numbers are the Core Rulebook's printed pages.

### Upgrading from 4.0.0

- Back up the world, then open it as a GM with "Run migrations on startup" on. The system updates each document once:
  - An NPC's Wound Rank count now includes Out, so a stored count of 1 or 2 moves up one and the NPC keeps the ranks it had (#155).
  - A rank track below zero, such as a negative Status, is stored as its rank and points (pp.94-95) (#195).
  - A Skill's rules now reach attacks made with it (p.80). An item that also carried a copy of the rule for attacks loses that copy, and a stored Fatigued or Fasting effect keeps its Skill penalty off attacks (#173).
  - A world upgraded from 3.2.1 has the old 3.x fields removed from its saved data (#182). A kata's or kiho's 3.x cost is kept for the XP history, and a kiho at cost 0 becomes a School Kiho (p.231). One whisper to the GM lists each School Kiho, each XP change, and each item whose Free Raises now wait to be used.
- The icon migration keeps item art you chose (#180), and the Emphasis migration matches old names only exactly or as singular and plural (#153).
- NPCs get "From armor": the part of the Armor TN that worn armor gives, which Grappled, Stunned, and armor-ignoring attacks take away (pp.88-89, 199) (#152). It starts at 0, so each NPC's Armor TN stays as entered until you fill it in.
- Schools get a kiho access choice. Blank reads the School as 4.0.0 did (p.266) (#159).

### Added

- Translations of the 4.0.0 text into German, Spanish, French, Brazilian Portuguese, and Russian, machine-made and open to native review (#128). Text added since shows in English until translated.
- PT Sans Narrow (SIL Open Font License 1.1) for Cyrillic text in core's display face (#161).
- Rule checks never dead-end (#223). Where the system refused before, a player's attempt asks the active GM to allow it, and a GM's own action is confirmed and goes through. This covers an effect or damage no roll of the player's backs, undoing someone else's damage, Void for Armor TN after the Round's first Turn, an item with unmet prerequisites, a duel with a Dazed duelist, Guard in the Full Attack Stance, a second Honor Roll in a session, maneuvers the attack's Raises do not pay for, a spell cast with no slot left (#158), and a prompt card whose time has passed (#179).
- When the GM rolls Initiative, a player character whose connected player marked a Void Point, with one left, gets a request card that player rolls (p.78). The GM's Roll Contested Strength rolls only the sides no connected player owns, then asks the GM whether to roll the rest (#165).
- Windows keep what you entered when they refuse it, and mark the field (#141). An action that changes nothing says why, and a choice made for you says what was chosen (#142).

### Fixed

Rolls:

- Keep only applies after the Ten Dice Rule (p.77) (#150)
- Declared Raises count in contests, grapples, and duels: a roll with Raises wins only by beating the other by 5 per Raise (pp.80, 87) (#166)
- Free Raises left after the TN and maneuvers become Increased Damage (pp.79, 87) (#157)
- A grapple Hit can take the grapple Skill's Free Raises (p.88) (#167)
- A Ring Roll cast as a spell is a Spell Casting Roll, so spell rules, slots, and the School Rank limit apply (pp.163-164) (#194)
- Every spell cast spends a slot (p.163) (#158)
- The Fear test posts one Fear card each player rolls from through the roll dialog, so a Void Point can be spent on it (pp.78, 90) (#151)
- An Honor Roll or re-roll replaces the original in the duel, contest, or grapple that recorded it, and a double click rolls once (p.92) (#169)
- A Void Point spend that fails gives back what the roll took (p.78) (#138), and Void Points are spent through the GM, so two clients cannot spend the same point (#170)
- The sheet's roll buttons show the pool the roll uses, with the Ten Dice Rule and every bonus (p.77) (#192)

Combat:

- Lost characters add their Taint Rank to Initiative (pp.81, 279) (#147)
- Disarm damage rolls 2k1 without the weapon's explode value or rules (p.86) (#148)
- The -10 for shooting into melee range is offered on every ranged attack, not only bows (p.199) (#149)
- Range rules apply only to attacks and their damage; ranged Armor TN bonuses stack by type and never take the TN below 5 (#171)
- A missed attack's card lists its maneuvers and what its Raises paid for (#136), and the attack dialog shows maneuver costs as they are chosen (pp.79, 86) (#135)
- Using Guard again replaces the old Guard (p.87) (#168). Guard, Full Defense, Void Armor, Center, and effects timed in Rounds or Turns end with their combat (p.84) (#178)
- Void for Armor TN is allowed during the Round's first Turn, whoever's Turn it is (p.78) (#197)
- Duel and grapple steps run once and in order, and the GM can redo or end a card (p.87) (#164)
- A creature with its own Wound list dies at the Wounds that list names (pp.318, 320) (#146)
- The same condition applied twice is held once (pp.89-90) (#177)
- Damage, condition, and grapple buttons stay pressable, and the card records what they did (#140, #223). A player's second Apply from a double click asks the GM instead of landing twice, and two results posted together both show on the card (#228)

Characters and XP:

- Kiho are tested, priced, and capped by the buyer's School: another monk school pays 1.5 times, a shugenja or ninja twice, and a buyer outside the Brotherhood knows no more kiho than the School Rank; the GM may still add one (pp.261, 266) (#159)
- A Skill granted by two items gets no more free ranks than it holds (p.103) (#160)
- A second School gives no creation Trait bonus (pp.102, 105) (#156)
- A School's Trait bonus stays in XP prices beside a legacy free Family rank (p.103) (#154)
- The XP manager shows errors and overspent XP instead of numbers that look real (p.103) (#145)
- A grant whose item cannot be found is noted to the GM and tried again later (#143)
- Rank controls reach 10, +1 never lowers a value, and NPC Trait arrows store the Trait without effect bonuses (p.76) (#196)
- A negative Status is stored and shown as its value (pp.94-95) (#195)

Rules on items and effects:

- A legacy bow's roll rules apply to its own rolls only, as a weapon's do, and a self Cost rule prices only the item that carries it, so an effect's no longer reprices every rank (#174)
- Rule values are checked: no NaN, Infinity, or fractions where a whole number belongs, the editor shows the error, and unknown fields are refused (#172)
- Selectors match Skill names and types whatever their case or spacing (#173)
- Rules that test the Wound Rank or a Ring see it during preparation (#175)
- Rule summaries describe each rule as the engine applies it (#199)
- Item effects open in the system's effect sheet with its Rules tab (#179)

Compendium packs:

- Bayushi and Mirumoto bonuses apply; Steel Within Silk and Thousand Fortunes are corrected; the Togashi Tattooed Order is added (#176)
- Spells show their keywords, and legacy bow items become weapons with weapon preparation (#202, #229)

Sheets and windows:

- Dialogs scroll their fields and keep their buttons in view (#134)
- Armor, Combat, and Wound configuration save each field as it changes (#137) and edit stored values, so rules no longer count twice (#184)
- The NPC sheet shows every item it holds, enriches its notes, and binds its portrait once (#183)
- The weapon sheet keeps its Skill, and NPC and world weapons can set it (#190)
- A gear button brings the open window to the front instead of opening a second (#189)
- The Condition manager changes only the conditions it offers, one click at a time (#191)
- Item chat cards show a bow's damage and only the Masteries reached (pp.133, 199) (#193)
- The effect panel shows lengths and uses left as they stand (#200)
- The PC sheet keeps its Clan current, Observers can read its items, and its controls follow ownership changes (#201)
- Custom Emphases take names in any script, and players change them through the GM (#188); saving a Skill keeps every Emphasis it holds (p.133) (#187)
- Translated sheets keep units beside their numbers and fit their selects (#161)
- Notices name the real reason (#144), and cards, the rest card, and the Ring filter show readable text (#185)
- Each client plays only the animations it may see: hidden attackers and blind rolls stay hidden, arrows point the right way, and auras follow statuses (#198)

Players and the GM:

- A player is told why the GM's side refused a request (#139)
- The GM's side checks what a player sends: an effect needs a roll that backs it, damage comes only from the player's own roll, flow cards only from the GM with fresh rolls, contest rolls and prompt answers only from who may make them, and a request card's Roll only on cards the GM posted (#162)
- A player's socket message cannot stop the GM's windows answering (#163), and a GM window in a background tab stays counted, so one client does the GM's work (#186)
- GM-side writes to one actor run one at a time, so none is lost (#170)

### For module and macro authors

- New GM queries: `l5r4-enhanced.allow`, `.spendVoid`, `.endGuard`, `.startGrapple`, `.replaceContestRoll`, `.changeCustomEmphases`. A refusal is thrown as an i18n key under `l5r4.ui.requests`.
- `roll` messages store `maneuvers.cost` and `range`.
- `actor.system.kihoBuyer` reports how a character learns kiho, from its Schools.

---

## [4.0.0] - 2026-11-23

4.0.0 runs on Foundry VTT 14 only and automates most of the Core Rulebook's mechanics: rules carried as data on items and effects, one roll dialog for every roll, effects that expire on their own, and damage that goes from the attack card to the target's Wounds. Page numbers below are the Core Rulebook's printed pages.

### Upgrading from 3.2.1

- Requires Foundry VTT 14.370 or later within version 14. Foundry 13 cannot install 4.0.0; stay on 3.2.1 there (manifest `https://github.com/ernieayala/l5r4/releases/download/v3.2.1/system.json`).
- The system id stays `l5r4-enhanced`, so worlds, flags, and the manifest URL are unchanged. The `l5r4-migrator` module is only for worlds from the old `l5r4` system.
- Back up the world, then open it as a GM. The migrations run once, on the first load by a GM, when "Run migrations on startup" is on (the default). They cover world actors and items, items on actors, unlinked tokens, and every unlocked Actor and Item compendium: unlock your world compendiums before that first load.
- What the migration converts:
  - Family and School Trait and Void bonuses become `TraitAdjust` rules.
  - An item's Free Raises value becomes a `FreeRaise` rule on every roll, which you can narrow on the Rules tab.
  - Master of Blood gets its rules.
  - Stance, condition, and Fear effects get their rules. An old Fear effect ends with the encounter. Old timed effects keep no duration.
  - NPCs with the stored 2k2 Initiative roll the formula instead.
  - Bows become weapons. Emphases split into available and trained lists. Icons move to `.webp`.
- Removed on load: the Skill "Insight bonus" field, the kata and kiho `cost` field, and the PC Void-on-Armor-TN markers.
- After upgrading, check:
  - XP totals. Void XP now counts its bonus, kata and kiho cost their Mastery Level, and Family and School bonuses to the same Trait are free. 3.2.1 counted a Family or School Trait bonus twice: the bonus raised the Trait, and the first rank bought to 3 was also free. 4.0.0 charges that rank at 4 × the new rank (p.103), so XP spent rises for characters who bought ranks in a Trait their Family or School raised.
  - Insight Rank. It counts only bought ranks and creation bonuses, plus Courtier and Etiquette Mastery Insight.
  - NPC Wounds and Initiative.
- A Full Defense roll saved by 3.2.1 is not carried over; 4.0.0 asks for the roll at each Turn start.
- Damage cards posted before 4.0.0 keep their Apply buttons.
- New text shows in English until each translation adds it. The status effect names moved from `EFFECT.*` to `l5r4.ui.statusEffects.*`.

### Added

- Rule engine: every Item and Active Effect carries `system.rules`, applied while the actor is prepared.
  - Rules support 28 keys, among them TraitAdjust, RollModifier, ArmorTN, Reduction, FreeRaise, DiceRule, ApplyCondition, ChoiceSet, GrantItem, Cost, and Prerequisite.
  - Selectors, predicates, and formulas such as `@rings.air` and `@school.rank` control where a rule applies and how much it gives. Typed bonuses stack as the book stacks them.
  - Armor rules apply while it is worn, weapon rules to that weapon's rolls, and kata, kiho, and tattoo rules while they are active. `ACTIVE_EFFECTS.md` describes every key.
- One roll dialog for Skill, Trait, Ring, spell, maho, attack, damage, Initiative, and inline rolls.
  - It lists each modifier with its source and a box to leave it off.
  - It covers Raises (at most the Void Ring, p.79), Free Raises, a Void Point (+1k1, p.78), an Emphasis (p.133), keeping fewer dice, and situational modifiers.
  - An attack starts at its target's Armor TN. The roll's context is stored on the chat message.
  - New chat menu entries: "Contested Roll" (p.80) and "Re-roll, keep the better".
  - Inline `[[XkY]]` rolls take `u` (unskilled), `e` (Emphasis), and `xN` (explode on N).
  - A Ring roll can cast a spell with no spell item, choosing the spell slot in the dialog.
- Effects and durations:
  - Stances and conditions are status effects that carry their rules. Effects expire at Turn start or end, Round end, combat end, the end of an encounter, or a time in the world, and are deleted when they do.
  - Dazed and Stunned roll their saves in the Reactions stage; the Dazed TN drops by 5 after each failure (p.89).
  - Full Defense asks for its roll at each Turn start. Center Stance gives +10 Initiative next Round and +1k1 plus the Void Ring on one roll (p.84).
  - Concentration asks for a Willpower roll after a heavy hit (p.166).
  - Fear ends with its combat or with the GM's "End encounter" control (p.90).
  - The once-per-Round Void Point limit warns without blocking (p.78).
  - Prone follows the Wound Rank at Down and Out.
- Damage loop:
  - The attack card rolls damage from the weapon, Strength, arrow, Increased Damage Raises, and rules, and applies it to the attack's target, or the selected tokens, after Reduction.
  - Invulnerability (p.319) and Spirit (p.320) creatures are handled.
  - "Reduce with Void" on the result card takes 10 Wounds off (p.78), and Undo reverses the damage. Past Out marks the character Dead (p.82).
  - Maneuvers paid with Raises (pp.85-87): Called Shot, Disarm, Extra Attack, Feint, Guard, Increased Damage, Knockdown.
  - Iaijutsu duels (pp.87-88) and grapples (pp.88-89) run as chat-card flows; Guard is set from the token controls (p.88).
- Rule authoring and character options:
  - A Rules tab on item sheets and on the system's Active Effect sheet, with a form per rule key and a JSON view.
  - Prerequisites, choices, and granted items are handled when an item is dropped on a character.
  - A School grants its Skills (p.102) and each Technique as its School Rank arrives. A second School asks whether to replace the first or add beside it.
  - Kata, kiho, and tattoos are switched on with a play button on the sheet.
  - The XP manager reads prices from `Cost` rules. A kiho can be marked a free School Kiho, with a warning past the School's allowance (p.231).
  - The Ledger records Honor, Glory, Status, and Taint gains and losses with a reason (p.90).
  - Shadowlands Taint penalties apply at Taint Ranks 3 and 4, and Embracing the Taint is a choice in the dialog (pp.277-279).
  - Item folders export and import items with their rules.
  - The PC sheet gets a recalculate button and a GM switch between computed and typed Insight Rank.
- Table tools:
  - Text links `@Check`, `@Damage`, `@Condition`, and `@Fear` work in journals, item descriptions, and chat. The GM's Check links also post request cards that each player rolls.
  - An effect panel (the hourglass in the token controls) lists effects with their source and remaining time.
  - Skills, weapons, spells, kata, kiho, Traits, and Rings drag to the hotbar as macros.
  - Wound and Void Point changes float over tokens.
- Compendium packs and browser:
  - 15 packs in the "L5R4 Core Rulebook" folder: Clans, Families, Schools, Techniques, Skills, Advantages, Disadvantages, Spells, Kata, Kiho, Tattoos, Weapons, Armor, Equipment, and Creatures (GM only).
  - Entries carry names, printed numbers, rules, and a page citation, never the book's text. Item sheets, NPC sheets, and chat cards show the source page.
  - A Compendium Browser (Browse in the Compendium sidebar) has tabs, filters, a name search, Add to your character, and the GM's creature Import.
- Settings:
  - "Optional rule: Honor Roll" (p.92), with a GM "New session" control.
  - "Floating Wound and Void numbers".
  - A GM design gallery.
- Weapons:
  - Thrown weapons can add Strength and explode (pp.200, 202).
  - Bows get a minimum Strength, mounted and on-foot TNs, and shots into melee (p.199).
- Skills: Skill Rank 10's Free Raise (p.133), Iaijutsu Mastery at Ranks 5 and 7 (p.140), and a Void Point that lets a rank-0 Skill roll as rank 1 (p.78).
- A struck duelist can yield (p.87).
- When the GM has the game open in more than one window, only one of them answers players' requests.

### Changed

- Wound penalties raise the TN instead of lowering the total (p.82). Healthy and Out carry no penalty.
- Unskilled rolls never explode and take no Raises or Free Raises; a Void Point on one gives +1k1 (pp.78, 80).
- The Raise limit is the Void Ring (p.79). Void Points are no longer spent on damage.
- Skill item bonuses and Full Attack's +2k1 count once.
- Initiative pools follow the Ten Dice Rule (p.77). A Void Point gives +10 for that roll only (p.78). A macro's own Initiative formula is used.
- Item chat cards post in the chat log's message mode instead of always publicly.
- Clan, Family, and School drops replace the old one in a single step.
- NPC attacks are three slots: deleting one clears it, and "Add Attack" fills the first empty one.
- Chat cards show a button only to the users who may press it.
- A roll with no TN shows only its Raises.
- Cards list every TN change the roll used.
- The Honor Roll takes the roller's dice penalties.

Wording. Dialog buttons name their action ("Set cap", "Allow", "Start session", "Spend Void Point", "Remove") in place of OK and Yes/No, and the XP manager's add button reads "Add XP". Window and card titles that pair a name with a label are one translatable phrase each; a translation that had translated the wound configuration title keeps it. A check made with a Void Point is labelled "[Void]" in place of "Void!". A spent spell slot reads "[Use spell slot Fire]" or "[Use Void spell slot]", and an empty Void slot reads "Void spell slots: 0".

CSS custom properties renamed. The Ring colors now hold whole colors instead of RGB triplets: read them as `var(--l5r4-color-ring-water)`, not `rgb(var(--water-ring-color))`.

- `--water-ring-color` -> `--l5r4-color-ring-water`
- `--earth-ring-color` -> `--l5r4-color-ring-earth`
- `--fire-ring-color` -> `--l5r4-color-ring-fire`
- `--void-ring-color` -> `--l5r4-color-ring-void`
- `--l5r4-ring-rank-backdrop-color` -> `--l5r4-color-ring-rank-backdrop`
- `--l5r4-ring-rank-backdrop-image` -> `--l5r4-image-ring-rank-backdrop`
- `--controls` -> `--l5r4-size-column-controls`
- `--air-ring-color` -> `--l5r4-color-ring-air`, also darker: `#64798d` in place of `#889eb3`, so ring text on it meets its contrast minimum

CSS classes renamed. Posted chat cards keep their stored classes (`chat-card`, `item`, `title`, and the rest), so their styles are unchanged.

- `main-sheet` -> `l5r4-sheet-body`
- `stats` -> `l5r4-sheet-main`
- `sidebar` (actor sheet column) -> `l5r4-sheet-sidebar`
- `actor-img` -> `l5r4-portrait`
- `actor-header` -> `l5r4-actor-header`
- `pc-info` -> `l5r4-pc-info`
- `limited-sheet` -> `l5r4-limited`
- `name` (Limited view heading) -> `l5r4-limited-name`
- `section-title` -> `l5r4-section-title`
- `section-container` -> `l5r4-section-body`
- `-bio-section` -> `l5r4-section -bio`
- `title` (section heading) -> `l5r4-section-heading`
- `title` (PC and NPC header label) -> `l5r4-form-field-label`
- `armor` -> `l5r4-section l5r4-armor`
- `combat` -> `l5r4-section l5r4-combat`
- `fear` -> `l5r4-section l5r4-fear`
- `wounds` (Wounds section root) -> `l5r4-section`
- `item-list` -> `l5r4-item-row-list`
- `-header` (sort header list) -> `l5r4-sort-header`
- `item` (header rows, NPC attack rows, XP manager rows) -> `l5r4-item-row`
- `item` (item card root on a sheet) -> `item l5r4-item-row` (`item` stays for posted cards)
- `item` (item sheet tab) -> `l5r4-tabs-tab`
- `item-sort-by` -> `l5r4-sort-header-button`
- `expanded-text` -> `l5r4-item-row-details`
- `emphasis-display` -> `l5r4-item-row-emphases`
- `spell-ring` -> `l5r4-item-row-cell`
- `spell-mastery` -> `l5r4-item-row-cell`
- `spell-cast` -> `l5r4-item-row-cell`
- `spell-range` -> `(removed)`
- `item-activate` -> `l5r4-inline-control-activate`
- `effect-controls` -> `l5r4-inline-control`
- `expandable` -> `l5r4-expand-control`
- `input-placeholder` -> `l5r4-form-field-value`
- `grid` -> `l5r4-grid`
- `wound-grid` -> `l5r4-wound-track`
- `fear-test` -> `l5r4-fear-test`
- `button-mask-container` -> `l5r4-button -roll`
- `trait-roll` -> `l5r4-button -roll`
- `mas` (roll button) -> `l5r4-button-under`
- `mas` (rank track) -> `l5r4-rank-control-under`
- `trait-rank` -> `l5r4-rank-control -trait`
- `trait-increase` -> `l5r4-rank-control-arrow -up`
- `trait-decrease` -> `l5r4-rank-control-arrow -down`
- `rank-name-container` -> `l5r4-rank-control -track`
- `rank-name` -> `l5r4-rank-control-value`
- `ranks` -> `l5r4-ranks`
- `ledger-open` -> `l5r4-ranks-ledger`
- `ring-name` -> `l5r4-ring-name`
- `ring-name-<ring>` -> `l5r4-ring-name -<ring>`
- `<ring>-ring` -> `l5r4-ring -<ring>`
- `<ring>-ring-img` -> `l5r4-ring-image`
- `ring-rank` -> `l5r4-ring-rank`
- `ring-rank-<ring>` -> `l5r4-ring-rank -<ring>`
- `trait` -> `l5r4-trait`
- `trait-stamina` -> `l5r4-trait -earth -stamina`
- `trait-willpower` -> `l5r4-trait -earth -willpower`
- `trait-strength` -> `l5r4-trait -water -strength`
- `trait-perception` -> `l5r4-trait -water -perception`
- `trait-reflex` -> `l5r4-trait -air -reflexes`
- `trait-awarness` -> `l5r4-trait -air -awareness`
- `trait-agility` -> `l5r4-trait -fire -agility`
- `trait-intelligence` -> `l5r4-trait -fire -intelligence`
- `void-points` -> `l5r4-void-points`
- `void-points-dots` -> `l5r4-void-points-dots`
- `-filled` (Void Point dot) -> `is-filled`
- `void-points-name` -> `l5r4-void-points-label`
- `void-dot` -> `l5r4-void-point`
- `traits-rings` -> `l5r4-traits-rings`
- `ring-roll` -> `l5r4-ring-roll`
- `effect-create`, `effect-edit`, `effect-toggle`, `effect-delete` -> `(removed)`; the controls carry `data-effect-create`, `data-effect-edit`, `data-effect-toggle`, `data-effect-delete`
- `title` (NPC attack row name) -> `(removed)`; the name keeps `l5r4-item-row-name`
- PC and NPC sheet windows add `l5r4-actor-sheet`, the item sheet window `l5r4-item-sheet`
- `spells` (spell slot group) -> `l5r4-spell-slots`
- `slots` -> `l5r4-spell-slot`
- `wealth` (item section fields) -> `l5r4-wealth`
- `l5r4-browser-tabs` -> `l5r4-tabs -filter`
- `l5r4-browser-tab` -> `l5r4-tabs-tab`
- `l5r4-browser-controls` -> `l5r4-compendium-browser-controls`
- `l5r4-browser-filters` -> `l5r4-compendium-browser-filters`
- `l5r4-browser-filter` -> `l5r4-compendium-browser-filter`
- `l5r4-browser-search` -> `l5r4-compendium-browser-search`
- `l5r4-browser-clear` -> `l5r4-compendium-browser-clear`
- `l5r4-browser-results-part` -> `l5r4-compendium-browser-results-part`
- `l5r4-browser-count` -> `l5r4-compendium-browser-count`
- `l5r4-browser-results` -> `l5r4-compendium-browser-results`
- `l5r4-browser-row` -> `l5r4-compendium-browser-row`
- `l5r4-browser-icon` -> `l5r4-compendium-browser-icon`
- `l5r4-browser-text` -> `l5r4-compendium-browser-text`
- `l5r4-browser-name` -> `l5r4-compendium-browser-name`
- `l5r4-browser-details` -> `l5r4-compendium-browser-details`
- `l5r4-browser-source` -> `l5r4-compendium-browser-source`
- `l5r4-browser-button` -> `l5r4-compendium-browser-button`
- `l5r4-browser-empty` -> `l5r4-compendium-browser-empty`
- `sheet-header` (item sheet) -> `l5r4-item-header`
- `profile` -> `l5r4-item-header-image`
- `header-fields` -> `l5r4-item-header-fields`
- `document-name` (item sheet) -> `l5r4-item-header-name`
- `prose-title` -> `l5r4-item-description-heading`
- `effects-list` -> `l5r4-effect-list`
- `effect` -> `l5r4-effect-list-row`
- `effect-name` -> `l5r4-effect-list-name`
- `l5r4-link` -> `l5r4-inline-link`
- `l5r4-link-request` -> `l5r4-inline-link-request`
- `l5r4-link-broken` -> `l5r4-inline-link -broken`
- `l5r4-link-reason` -> `l5r4-inline-link-reason`
- `check-pool` -> `l5r4-check-dialog-pool`
- `check-modifiers` -> `l5r4-check-dialog-group`
- `check-substitutes` -> `l5r4-check-dialog-group`
- `check-extras` -> `l5r4-check-dialog-group`
- `maho-dialog` -> `l5r4-check-dialog-group`
- `check-modifier` -> `l5r4-check-dialog-modifier`
- `check-modifier-label` -> `l5r4-check-dialog-modifier-label`
- `check-modifier-value` -> `l5r4-check-dialog-modifier-value`
- `warning-text` -> `l5r4-check-dialog-warning`
- `l5r4-ledger` -> `l5r4-ledger-dialog`
- `ledger-entries` -> `l5r4-ledger-dialog-entries`
- `ledger-track` -> `l5r4-ledger-dialog-track`
- `ledger-points` -> `l5r4-ledger-dialog-points`
- `ledger-reason` -> `l5r4-ledger-dialog-reason`
- `rules-toolbar` -> `l5r4-rules-editor-toolbar`
- `rules-mode` -> `l5r4-rules-editor-mode`
- `rules-json` -> `l5r4-rules-editor-json`
- `rules-add` -> `l5r4-rules-editor-add`
- `rule-card` -> `l5r4-rules-editor-card`
- `rule-delete` -> `l5r4-rules-editor-delete`
- `rule-error` -> `l5r4-rules-editor-error`
- `rule-field` -> `l5r4-rules-editor-field`
- `xp-modal-dialog` (window) -> `l5r4-xp-manager`
- `xp-breakdown-list` -> `l5r4-xp-manager-breakdown`
- `wound-config-app` (window) -> `l5r4-wound-config`
- `armor-config-app` (window) -> `l5r4-armor-config`
- `combat-config-app` (window) -> `l5r4-combat-config`
- `condition-manager` (window) -> `l5r4-condition-manager`
- `condition-manager-container` -> `l5r4-condition-manager-body`
- `emphasis-manager` (window) -> `l5r4-emphasis-manager`
- `emphasis-manager-container` -> `l5r4-emphasis-manager-body`
- `emphasis-list-container` -> `l5r4-emphasis-manager-list`
- `custom-emphasis` -> `l5r4-emphasis-manager-item -custom`
- `npc-attack-config` (window) -> `l5r4-npc-attack-config`
- `wealth-manager` (window) -> `l5r4-wealth-manager`
- `wealth-display` -> `l5r4-wealth-manager-display`
- `wealth-item` -> `l5r4-wealth-manager-item`
- `wealth-value` -> `l5r4-wealth-manager-value`
- `controls` (row control cluster) -> `l5r4-inline-control -reveal`
- `button` (roll button face) -> `l5r4-button-face`; the face is a `<button>`
- `title` (XP manager and NPC attack row names) -> `l5r4-item-row-name`
- `clickable` (XP manager cap) -> `l5r4-xp-manager-cap`
- `check-maneuvers` -> `l5r4-check-dialog-maneuvers`
- Section roots, template roots, and item tab panels gained `l5r4-` block classes (`l5r4-section`, `l5r4-item-details`, `l5r4-item-modifiers`, `l5r4-<window>-body`); their old classes stay

Clickable controls are `<button type="button">` in place of `<a>`, `<span>`, and `<div>`; core's focus ring shows on them, and on a sheet the viewer cannot edit core disables them. Icon-only controls carry `data-tooltip` and `aria-label` in place of `title`.

Data attributes and prepared values renamed (none is stored in world data):

- `data-system-ring` (Ring roll) -> `data-ring-key`
- A Skill's prepared `system.rollDice`, `system.rollKeep`, and `system.keepDice` -> `system.roll`, `system.keep`
- A spell's prepared `system.castTN` -> `system.castTn`
- `L5R4Combat.resolveInitiativeBonuses` -> `L5R4Combat.askInitiativeBonuses`; `L5R4Combat.events` -> `L5R4Combat.EVENTS`
- `CONFIG.l5r4.npcNumberWoundLvls` -> `CONFIG.l5r4.npcNumberWoundLevels`

### Removed

- `template.json`, replaced by one data model per Actor and Item type.
- The Skill "Insight bonus" field (#75), the kata and kiho `cost` field (#43), and the PC fields `armorTn.useVoid` and `voidRound`. A Void Point on Armor TN is now an effect that lasts to the end of the Round (p.78).
- The `voidInitiative` actor flag and the Combat and Combatant prototype patches.
- The 3.2.1 `attackBonus` and `damageBonus` effect flags and behavior keyed by stance or item name; rules replace them.
- CSS rules no template used: `-gap-xl`, `clear-btn`, `void-points-amount`, `item-list -advantages`, `expanded-text -npc`, `editor-container`, `price-section`, `price-field`, `sheet-content > h4`
- Classes no style or script read: `info-group`, `sized`, `effects` (item effects tab wrapper), `message` (design gallery), `rules` (Active Effect Rules tab)

### Fixed

Rules checked against the Core Rulebook:

- An exploding 10 adds to its own die before dice are kept (p.77) (#46)
- Ten Dice Rule: extra rolled dice become kept dice only while fewer than ten are kept, then each extra die is +2, and no pool keeps more than it rolls (pp.77, 89) (#47). The Little Truths option adds +2 only to pools that conversion left under ten kept dice (#71)
- A contested roll with Raises must win by 5 per Raise (p.80) (#48)
- Full Attack's +2k1 applies to melee attacks only (p.84) (#49)
- Dazed no longer lowers damage rolls, reaches Initiative, and prevents starting a duel (p.89) (#50)
- Prone gives -2k0 to attacks with weapons that are not large (p.89) (#51)
- Armor Piercing and Flesh Cutter arrows change the target's armor bonus (p.199) (#52)
- Riding armor gives its mounted bonus and its penalty on foot (p.198) (#53)
- A Feint's margin is measured against Armor TN + 10 (p.86) (#54)
- Insight counts bought ranks and creation bonuses only (p.104) (#55); Courtier and Etiquette add their Mastery Insight (pp.135-136) (#72)
- Spell Casting: players cannot cast above their School Rank unless the GM allows it, Affinity and Deficiency move that limit, Void spells roll Void, and universal spells use the chosen element (pp.163-165) (#57)
- Master of Blood adds +10 to the TN of spells that are not maho (p.280) (#58)
- Skill Rank 10 gives its Free Raise (p.133) (#59)
- Fear and Dazed reach the Initiative pool (pp.89-90) (#60)
- The duel Assessment counts an NPC as Insight Rank 1 (p.87) (#61)
- Maho Taint goes through the ledger and rolls into a new Taint Rank (p.275) (#62)
- Status can go below 0 (pp.94-95) (#63)
- Family and School bonuses to the same Trait, and to Void, are free creation ranks (pp.102-103) (#44, #65)
- Lost characters add their Taint Rank to physical Trait rolls and have no Void Points (p.279) (#68)
- An item's Free Raises no longer reach every roll (p.79) (#69)
- Horsemanship Rank 3 allows Full Attack while mounted (pp.89, 140) (#73)
- The Honor modifier against Intimidation applies to resisting rolls only (p.91) (#81)
- Strength from an Active Effect reaches weapon damage, and XP charges only bought Strength (pp.103, 198) (#29)
- NPC Initiative rolls (1 + Reflexes)k(Reflexes) (p.81) (#30)
- A weapon's "Explodes on" value applies to its damage rolls (p.77) (#37)
- NPC formula Wound levels keep their Earth-based values (p.82) (#38)
- NPCs heal on a long rest (p.84) (#40)
- Mounted +1k0 reaches Skill weapon attacks (p.89) (#41)
- Shift-click Trait rolls include Trait bonuses (#42)
- Kata and kiho XP is their Mastery Level (pp.231, 259) (#43)
- Timed effects on unlinked combatants keep expiring after a reload (#45)

Found in play:

- The Rules tab no longer marks a `{choice:...}` placeholder as an error (#74), and saving an item sheet keeps a rule value its list has no option for (#84)
- Clicking an item sheet's image opens the file picker (#76)
- A School grants each Technique once (#80)
- Skill and spell rows with Mastery, area, or duration lines expand (#83)
- A School's Skill choice no longer offers Skills it already grants (p.102) (#85)
- The Wound configuration mode saves when changed from the keyboard (#86)
- The XP manager names Trait and Void purchases by the ranks on the sheet (p.103) (#87)
- The School badge on Skill rows stays visible on darker rows (#88)
- The browser's Trait filter shows "Void" translated (#89), and its Page filter leaves out entries with no page (#95)
- A kiho above the character's Mastery Level is refused for a player and allowed for the GM (p.261) (#90)
- A new PC starts with Void Points equal to its Void Ring (p.78) (#91)
- The Disadvantage XP cap and manual XP changes are GM only (#92)
- A second School asks to replace or add before its choices, gives no free Skills, and holds its Techniques until its Skills reach rank 1 (p.151) (#93, #96); the Bio lists every School (#97)
- An NPC attack with no damage shows no damage button (#94)
- A roll with no TN no longer shows a TN made from its Raises (p.80) (#98)
- The browser's Import asks before replacing a world creature (#100)
- Changing a bow's arrow updates its damage button at once (pp.198-199) (#101), and its attack dialog lists the arrow's Armor TN change (p.199) (#105)
- Out shows no TN penalty (p.82) (#102)
- The sheet's Initiative pool follows the Ten Dice Rule under Fear (pp.77, 89) (#103), and a Void Point spent on Initiative counts in Round 1 (pp.78, 81) (#104)
- The Honor Roll is offered only to a character with an Honor Rank, once per session, with the roller's dice penalties (pp.90, 92) (#107, #111, #114)
- Undo shows only to the roller's owner and the GM (#108), and other card buttons only to who may press them (#112)
- A save card takes one roll per save, and Stunned ending at Round end posts none (p.89) (#109, #116)
- Effects timed to a Turn end from the actor's own combat (p.84) (#110)
- "Reduce with Void" with no Void Points warns the player who clicked it (p.78) (#113)
- A grapple's TN change shows in the dialog and on the card (p.88) (#115)
- A Void Point that brings Wounds back within Out lifts Dead (pp.78, 82) (#117)
- A Technique's Focus bonus is offered on the duel's Focus roll only (#118), and Focus Free Raises reach the Strike (pp.79, 87) (#119)
- Air Fist lowers unarmed damage only (p.262) (#121)
- The Void Point dots and Void Points held follow a maximum lowered by Taint (pp.278-279) (#122, #124)
- Maho's extra blood Free Raises can lower the TN (pp.79, 268) (#123)
- Memorizing a spell no longer has other clients write the caster's XP (#125)
- A monk's School Kiho cost no XP (p.231) (#127)
- When the GM has the game open in two windows, a player's request is carried out once (#82)

Sheets and windows:

- NPC sheet Skills sort by their Roll and Emphasis heads, which did nothing before
- NPC sheet attack rows show the attack's damage type in the Type column, which was always empty
- Two overlapping casts could spend one spell slot twice or leave a negative count; an unknown Ring or a missing caster now gets its own message
- A cast refused for want of a spell slot no longer rolls or posts a card: the slot is spent before the roll, and a cast that stops before it rolls (a Void Point it cannot spend) gets its slot back
- Removing an item, an NPC attack, or a custom Emphasis says what goes with it
- The spell element choice names its list for screen readers
- A section's expand arrow points the way the section is, after the sheet redraws
- Each Ring's roll button names its Ring ("Roll Air") in place of "Ring Roll"
- A damage card posted before 4.0.0 applies at most 99 Wounds from its stored damage
- Pools, ranks, and other numbers line up in their columns (tabular figures); the XP manager's separators match core's windows

### For module and macro authors

- `game.system.api.rollItem(uuid)` and `rollTrait(actorUuid, key)` are new; the hotbar macros call them.
- `CONFIG.Dice.terms.d` is the system's `L5R4Die`, whose `xa` modifier adds an explosion to its die.
- ChatMessage types `roll` (pool, modifiers, TN, Raises, target, outcome) and `checkRequest`.
- `CONFIG.Combat.documentClass` and `CONFIG.Combatant.documentClass` are `L5R4Combat` and `L5R4Combatant`. Active Effects carry `system.rules`, `system.level`, and `system.group`, and use v14 `system.changes`. A Trait change must use the `initial` phase to reach derived values.
- Expired effects are deleted. `encounterEnd` is a new expiry event.
- The hook `l5r4-enhanced.immuneStatus` (actor, effect) fires when a `ConditionImmunity` rule blocks a status.
- GM queries: `l5r4-enhanced.damage`, `.flow`, `.applyEffect`, `.settleCenter`, `.endConcentration`, `.answerPrompt`. The system uses the `system.l5r4-enhanced` socket channel.
- Status effect ids are unchanged; an effect created with only `statuses: [id]` gets that status's rules.

---

## [3.2.1] - 2025-11-03

### Removed

- Roll dialog settings (trait, skill, spell, weapon)
- Automatic insight rank calculation setting
- NPC void points display setting
- Default NPC wound mode setting

### Changed

- Armor stacking setting moved to Combat Config dialog
- NPC void points auto-show when Void Ring >= 1
- NPC trait controls use direct increase/decrease buttons
- TraitHandler integrated for NPC trait adjustment

### Added

- `TraitHandler.increase()` - direct trait increment
- `TraitHandler.decrease()` - direct trait decrement
- Shift+Click rank mode toggle tooltip
- Combat configuration labels in localization
- Armor stacking labels in localization

### Fixed

- `calculateXpDataVersion()` handles null/undefined actors
- `calculateXpDataVersion()` handles missing items property
- Test assertions updated for removed settings

---

## [3.2.0] - 2025-10-30

### Added

**Visual Animation System**

- New animation system for stances, conditions, and attacks using Sequencer + JB2A
- Stance animations: Full Attack, Full Defense, Center with visual effects
- Condition animations: Blinded, Dazed, Fatigued, Prone, Stunned, Grappled
- Attack projectile animations: arrows and kunai for bow/weapon attacks
- Animation manager for lifecycle control (play, remove, cleanup)
- Asset library with JB2A asset mapping and module detection
- Hook integration for ActiveEffect and Actor lifecycle events
- Graceful degradation when Sequencer/JB2A modules not installed
- Automatic animation cleanup on effect removal or actor deletion
- Target-based attack animations triggered from chat messages

**Armor Configuration Dialog**

- ApplicationV2-based armor configuration interface
- Edit armor TN bonus and reduction values
- Armor stacking rules configuration (highest only or all stack)
- Integrated with character sheet armor management
- Form validation and proper data persistence

**Condition Manager Dialog**

- Centralized status effect management interface
- Toggle all conditions and stances from single dialog
- Visual status indicators for active effects
- Quick access to all L5R4 status effects
- Integrated with character sheet for easy condition tracking

**Combat Configuration Dialog**

- Initiative modifier configuration
- Movement rate adjustments
- Combat-related settings in dedicated interface
- Streamlined combat setup workflow

**Wealth Manager**

- New modal wealth management application with calculator-style UI
- Add/remove money by denomination (koku, bu, zeni) with validation
- Currency conversion: 10 zeni ↔ 1 bu, 5 bu ↔ 1 koku
- Prevents negative wealth values with Math.max clamping
- No auto-normalization (5 bu stays 5 bu, not converted to 1 koku)
- Calculator icon launcher on character sheet
- Comprehensive localization in all 6 languages (en, de, es, fr, pt-BR, ru)
- 24 integration tests covering edge cases and error conditions

**Race Condition Protection**

- Roll handlers now prevent double-click exploits using in-progress tracking
- Each roll type tracked independently (skill, attack, trait, ring, spell, weapon, NPC)
- Simultaneous different rolls allowed while preventing duplicate submissions
- Protection covers all roll types: skill, attack, trait, ring, spell, weapon, NPC attacks
- Async/await pattern ensures proper cleanup after roll completion

**Hook Registration System**

- Centralized hook registration in `register-all.js`
- Single point of reference for all active hooks
- Improved debugging and maintenance of hook interactions
- Clear documentation of hook categories and execution order

**Comprehensive Test Suite**

- 18 new integration test files for edge cases and race conditions
- 6 new unit test files for services and utilities
- Tests cover: actor creation, attacks, conditions, damage, emphasis reroll, initiative
- Tests cover: item creation, migrations, skill advancement, spell slots, stances, wounds, XP
- Race condition tests for critical workflows
- Edge case coverage for all major systems

**Validators Module**

- New `utils/validators.js` for input validation
- Centralized validation logic for data integrity
- Type checking and range validation utilities

### Enhanced

**Roll System**

- All roll handlers now async with proper error handling
- Race condition protection across all roll types
- Improved roll key generation for tracking
- Better cleanup with try/finally blocks
- Consistent async patterns throughout roll services

**Resource Management**

- Spell slot manager enhanced with better validation
- Void Point manager improved with edge case handling
- Resource depletion checks more robust
- Better error messages for resource failures

**XP System**

- XP calculations refactored for clarity
- XP formatter improved with better output
- XP versioning enhanced for migration tracking
- Emphasis XP tracking more reliable
- Better handling of custom emphases

**Migration System**

- Migration helpers improved with better error handling
- Icon path migration more robust
- Emphasis migration enhanced with deduplication
- Schema application more reliable
- Embedded items migration improved
- Bow-to-weapon migration enhanced

**Dialog System**

- Roll modifier dialog improved with better layout
- Spell cast dialog enhanced with clearer options
- Maho cast dialog improved for usability
- Better keyboard navigation in all dialogs

**Chat System**

- Chat damage buttons more reliable
- Combat Void spending hooks improved
- Better error handling in chat message creation
- Improved chat card formatting

**Combat System**

- Initiative modifiers now properly configurable
- Movement tracking enhanced with configuration options
- Combat modifiers integrated into derived data calculations

**Code Quality**

- Consistent async/await patterns throughout
- Better error handling with try/catch/finally
- Improved JSDoc documentation
- Cleaner code organization
- Reduced code duplication
- Resolved 18 ESLint unused variable warnings
- Fixed deprecated CONST.CHAT_MESSAGE_TYPES usage (replaced with CONST.CHAT_MESSAGE_STYLES)
- Improved code formatting with Prettier
- Better JSDoc documentation for animation system

### Fixed

**Roll System**

- TN calculation reflects declared raises only
- Free raises reduce required roll result, not TN
- Void point tracking now properly handles edge cases
- Unskilled roll mechanics fixed to prevent incorrect calculations

**Character Sheet**

- Fixed trait values stacking on sheet recalculation
- Trait bonuses now apply correctly without duplication

**Deprecation Warnings**

- Updated chat message type constants to use CONST.CHAT_MESSAGE_STYLES
- Resolved Foundry v13 API deprecation warnings

**Code Cleanup**

- Fixed race condition protection in roll handlers
- Improved async/await patterns in animation hooks
- Better error handling throughout animation system

**Emphasis Migration**

- Old emphases now properly marked as trained (selected) in new system
- Trained emphases are now correctly added to `trainedEmphases` array during migration
- Previously purchased emphases no longer appear as unpurchased after migration

**Icon Migration**

- Fixed embedded item icons not updating on actor sheets
- Icon migration now processes items owned by actors (embedded items)
- Items on character sheets will now properly update from old PNG to new WebP icons

**Race Conditions**

- Fixed double-click exploits in all roll handlers
- Fixed race conditions in actor creation workflows
- Fixed race conditions in item creation workflows
- Fixed race conditions in damage application
- Fixed race conditions in initiative rolls
- Fixed race conditions in skill advancement
- Fixed race conditions in XP tracking

**Resource Management**

- Fixed spell slot depletion edge cases
- Fixed Void Point spending edge cases
- Fixed resource restoration during rest
- Better validation prevents negative resources

**Roll System**

- NPC rolls use unified simple-roll system
- Formula builder edge cases handled
- Unskilled rolls properly handled
- Wound penalty application improved

**UI/UX**

- Removed transition animation on inline controls to prevent visual glitches
- Fixed item list styling issues
- Better visual feedback for roll progress

### Removed

**Code Cleanup**

- Cleaned up unused imports and dependencies
- Streamlined NPC roll system

### Technical

**Architecture**

- Centralized hook registration pattern
- Improved separation of concerns in roll handlers
- Better async/await patterns throughout
- Enhanced error handling strategies
- Race condition protection infrastructure
- New `services/animations/` module structure
- Modular animation system with clear separation of concerns
- Hook-based integration with Foundry lifecycle events
- Asset library abstraction for JB2A integration
- Animation manager service for centralized control

**Dependencies**

- Sequencer module integration (optional, graceful degradation)
- JB2A module integration (optional, graceful degradation)
- System functions without animation modules installed

**Testing**

- 18 new integration test files
- 6 new unit test files
- Comprehensive edge case coverage
- Race condition test suite
- Better test organization and fixtures

**Performance**

- Reduced code duplication in roll handlers
- More efficient roll tracking
- Better resource cleanup
- Optimized migration processes

---

## [3.1.1] - 2025-10-27

### Fixed

**Emphasis Migration**

- Improved emphasis string-to-array migration with intelligent matching
- Case-insensitive matching for official emphases (e.g., "katana" → "Katana")
- Singular/plural matching (e.g., "Dog" → "Dogs", "horse" → "Horses")
- Automatic custom emphasis creation for non-matching items
- Backward compatibility: old `emphasis` field preserved in template.json to prevent data loss
- Migration now merges old and new data safely (idempotent with deduplication)
- Preserves existing `trainedEmphases` during migration

### Enhanced

**Migration Safety**

- Migration can run multiple times safely without duplicating data
- Existing emphasis data is never lost during system updates
- Proper logging of created custom emphases during migration

---

## [3.1.0] - 2025-10-27

### Added

**NPC Attack Editor**

- ApplicationV2-based dialog for editing NPC attack and damage values
- Form fields for attack roll (XkY format) with `roll`, `keep`, `modifier` inputs
- Form fields for damage roll (XkY format) with `roll`, `keep`, `modifier` inputs
- Action type selection dropdown (Simple, Complex, Free, Reaction)
- Damage type text field for specifying damage nature
- Edit buttons integrated into NPC sheet for all three attack slots (attack1, attack2, attack3)
- Proper form submission handling with `_onSubmit` and `_onSave` actions
- HandlebarsApplicationMixin template rendering
- Localized labels using `game.i18n` for all form fields
- Window configuration with auto-height and non-resizable settings
- Direct actor update via `actor.update()` with proper system path targeting

### Enhanced

**NPC Sheet Integration**

- Attack editing workflow streamlined with dedicated dialog
- Consistent form patterns across NPC attack configuration
- Improved UX for managing multiple NPC attacks

---

## [3.0.0] - 2025-10-26

### Breaking Changes

**Test Infrastructure**

- Added comprehensive test suite requiring Quench module for integration tests
- Development workflow now includes mandatory testing before releases

### Added

**Raise & Free Raise System**

- Complete raise mechanics for all roll types (skill, trait, ring, spell, weapon, NPC)
- Declared raises increase TN by 5 each (maximum = Void Ring rank)
- Free Raises reduce TN by 5 each without Void Ring limit
- Raise input fields in all roll dialogs
- Free Raise calculation from items, advantages, techniques
- Unskilled rolls cannot declare raises
- Affinity grants 1 free raise for spell casting
- TN floor at 0 (cannot go negative)
- Visual display of raises and free raises in chat cards
- Game rules citations from Skills_and_Rolls.md

**Damage Application System**

- Apply Wounds button in damage roll chat cards
- Reduce with Void button for Void Point damage reduction (-10)
- Automatic armor reduction applied to incoming damage
- Multi-step damage calculation: Void Point → Armor → Final damage
- Visual notifications showing damage breakdown
- Armor reduction displayed in damage notifications
- One-click damage application to selected tokens

**Armor Reduction**

- Automatic damage reduction from equipped armor
- Reduction value calculated in prepareDerivedData
- Stacking rules support (highest only or all stack)
- Integration with damage application workflow
- Visual feedback showing armor effectiveness
- Works with Void Point reduction (Void first, then armor)

**Guard Maneuver Status Effects**

- Guarding status: -5 Armor TN penalty while protecting ally
- Guarded status: +10 Armor TN bonus while being protected
- Manual application by players when Guard action declared
- Proximity tracking per L5R4 tabletop rules (5 feet)
- Duration until guardian's next turn
- Integration with condition effects system

**Movement Tracking**

- Water Ring-based movement calculation
- Movement rates displayed in Combat section
- Condition penalties affect movement (Blinded -2 Water Ring)
- Automatic calculation from Water Ring value
- Visual display on character sheets

**Item Sheet Redesign**

- 4-tab modular system: Description, Details, Modifiers, Active Effects
- Eliminated 150+ lines of duplicate template code
- Conditional tab visibility based on item type
- Type-specific content in organized partials
- Improved maintainability with DRY architecture
- Better UX with categorized item properties
- Tab state management with ApplicationV2 PARTS pattern

**Emphasis System Overhaul**

- Multiple emphases per skill support
- `availableEmphases` array for skill options
- `trainedEmphases` array for purchased emphases
- Proper XP tracking for each emphasis (2 XP each)
- Emphasis Manager integration
- Migration from legacy single `emphasis` string field

**Spell Memorization**

- `memorized` boolean field on spell items
- Tracking for prepared/memorized spells
- Integration with spell management workflow

**Comprehensive Test Infrastructure**

- 440+ passing unit tests (Vitest)
- Integration test suite (Quench)
- Test fixtures for actors and items
- Smoke tests for all modules
- Unit tests for utilities and calculations
- Integration tests for services, sheets, workflows
- Test documentation in tests/README.md
- npm scripts: test, test:watch, test:ui, test:coverage
- Automated test execution in development workflow

**Void Point Combat Spending**

- Initiative Void Point spending hook
- Void Point expenditure tracking in combat
- Integration with combat tracker

**Healing Stamina Modifier**

- `healingStaminaMod` field for custom healing rate adjustments
- Allows modifying Stamina multiplier in heal rate calculation

### Enhanced

**Roll System**

- All roll types support raises and free raises
- TN calculator handles raise mechanics (+5 per raise)
- TN calculator handles free raise mechanics (-5 per free raise)
- Raise validation against Void Ring limit
- Unskilled roll detection prevents raise declaration
- Roll dialogs display raise inputs and free raise totals
- Chat messages show declared raises and free raises

**Damage System**

- Damage rolls create interactive chat cards
- Apply damage with single click
- Void Point reduction option in chat
- Armor reduction automatic and transparent
- Damage notifications show full breakdown
- Integration with token selection

**Condition Effects**

- Guard maneuver conditions (Guarding/Guarded)
- Armor TN modifiers from conditions
- Movement penalties from conditions (Blinded)
- Comprehensive condition tracking in prepareDerivedData

**Item Management**

- Modular item sheet templates
- Type-specific detail sections
- Organized modifier displays
- Cleaner Active Effects tab
- Reduced code duplication across item types

**XP System**

- Multiple emphasis tracking per skill
- Proper XP calculation for each trained emphasis
- Emphasis Manager displays all trained emphases
- XP recalculation includes emphasis costs

**Migration System**

- Free Raises field migration for all items
- Emphasis array migration from legacy string field
- Embedded items migration support
- Compendium migration support
- World-level migration execution

**Documentation**

- Comprehensive testing guide in CONTRIBUTING.md
- Testing philosophy and tier system
- AAA pattern examples
- Quench integration patterns
- Troubleshooting guide for tests
- Inline code documentation expanded

### Fixed

**Critical Bugs**

- Stance TN stacking bug (Issue #2): Removed queueMicrotask wrapper causing race condition
- Automatic trait changes during form submissions (Issue #1): Removed convertSubmitData corruption
- Emphasis XP tracking: Now uses trainedEmphases array instead of single string
- Ten Dice Rule test: Corrected test expectations

**Roll System**

- Raise validation against Void Ring maximum
- Free raise calculation from multiple sources
- TN floor enforcement (minimum 0)
- Unskilled roll raise prevention

**Item System**

- Equipped checkbox now functional on armor items
- Bow weapon icons display correctly
- Item sheet tab state persistence
- Template path references updated

**Effect System**

- Stance conflict removal synchronized
- Effect cleanup in test hooks
- Duplicate status ID declarations removed
- Guard status effect integration

**Migration System**

- Free Raises defaults backfilled for existing items
- Emphasis migration handles legacy data
- Embedded items properly migrated
- Migration execution order documented

### Technical

**Architecture**

- Modular item sheet template system
- Service-oriented raise management
- Centralized TN calculation
- Condition effects calculation module
- Test fixture infrastructure
- Mock data generators

**Code Quality**

- 73 unit tests for TN calculator
- 21 integration tests for roll types
- 561 total tests passing
- Comprehensive JSDoc coverage
- Game rules citations in code
- Linting and formatting enforced

**Performance**

- Reduced template duplication
- Optimized item sheet rendering
- Efficient raise calculation
- Streamlined damage application

---

## [2.2.1] - 2025-10-25

### Fixed

- Fixed 404 error for test file on fresh builds by converting static import to dynamic import
- Test files now only load when Quench module is active, preventing errors in production

---

## [2.2.0] - 2025-10-16

### Added

**Fear System**

- Fear mechanic for supernatural encounters
- Fear Rank 1-10 on NPC actors
- Automatic TN calculation: 5 + (5 × Fear Rank)
- Willpower + Honor Rank resistance rolls
- Failed tests apply -XkY penalty via Active Effects
- Catastrophic failure (fail by 15+) detection
- Fear test button on NPC sheets
- Multi-target testing (all controlled tokens)
- Fear status effect with custom icon
- Chat cards for test results
- Six-language localization
- Lock mechanism prevents concurrent execution

**Mounted Combat**

- Mounted status via Active Effects
- +1k0 attack bonus vs unmounted targets
- Horsemanship skill detection (multi-language)
- Visual status indicators on tokens
- Integration with attack roll system
- Works for PC and NPC attacks

**Long Rest & Healing**

- Natural healing: (Stamina × 2) + Insight Rank per night
- Resource restoration: spell slots, Void Points
- Fatigued condition removal
- Healing chat cards
- Rest button on character sheets

**UI Improvements**

- Rest button on PC/NPC sheets
- Fear test button on NPC sheets
- Mounted status toggle
- Status effect indicators
- New chat card templates

### Enhanced

**Combat**

- Attack bonuses include mounted calculations
- NPC attacks integrate stance, mounted, circumstance bonuses
- Target detection for mounted status

**Actor Data**

- `fear` structure on NPC actors
- Wound heal rate calculation
- Fear mechanics in derived data prep

**Services**

- `fear.js` - Fear mechanics
- `mounted-combat.js` - Mounted status and bonuses
- `rest.js` - Long rest and healing
- Lock mechanisms for click handlers

**Chat**

- Healing template
- Fear test results
- Speaker attribution
- Error handling

**Calculations**

- `fear-system.js` calculation module
- Heal rate: (Stamina × 2) + Insight Rank
- Fear TN: 5 + (5 × Fear Rank)
- Mounted bonus calculation
- Catastrophic failure (margin ≤ -15)

**Localization**

- Fear system (en, es, fr, pt-BR, de, ru)
- Healing notifications
- Mounted combat labels

### Fixed

- Single transaction for rest operations
- Void Point restoration uses Void Ring rank
- Fear effect status flag structure
- Spell slot restoration references ring values
- Horsemanship detection across languages
- Error handling for healing/Fear edge cases
- Chat message failure notifications

---

## [2.1.0] - 2025-10-15

### Fixed

- Header control duplication in actor sheets
- Removed deprecated edit mode toggle from PC sheet

### Enhanced

- Ternary operator formatting
- Build script: lint + format in single command
- JSDoc for sheet architecture
- Simplified package.json scripts

---

## [2.0.0] - 2025-10-10

### Breaking Changes

**Third-Party Developers**

- 4 monolithic files split into 60+ modules
- File paths and imports reorganized
- Internal APIs changed

**License**

- GPL v2 → MIT License

### Architectural Rewrite

**Before**: 4 files (3,016 lines)

- config.js, dice.js, stance.js, utils.js

**After**: 60+ focused modules

- 5 config
- 8 actor calculations
- 11 item lifecycle
- 18 dice services
- 8 stance automation
- 3 XP management
- 11 sheet handlers
- 7 utilities

### Added

**Mounted Combat**

- Mounted status via Active Effects
- +1k0 attack bonus vs unmounted targets
- Full Attack stance support (no restrictions)
- Visual feedback for stances
- Works for PC and NPC

**Combat Stances**

- Stance dropdown on character sheets
- Five stances: Attack, Full Attack, Defense, Full Defense, Center
- Automatic mutual exclusion
- Stance persistence through combat

**UI Improvements**

- Shift+Click to post items to chat
- Hover tooltips with keyboard hints
- Fade-in controls
- Improved hover animations

**Icon System**

- PNG → WebP migration (60% smaller)
- Automatic token image migration
- Fixed bow weapon icons

**Development**

- CONTRIBUTING.md (architecture, guidelines)
- game-rules/ (38 L5R4 reference files)
- Quench integration test suite
- Comprehensive JSDoc

### Enhanced

- Attack bonus consolidation
- NPC attacks include stance, mounted bonuses
- Full Defense shows actual dice rolls
- Chat card formatting
- Single Responsibility Principle
- Clear separation of concerns
- Code splitting for performance

### Fixed

- Bow weapon icons display correctly
- Token image migration
- Full Defense chat card formatting

### Migration

- **Users**: No action required
- **Developers**: Review CONTRIBUTING.md for new paths
- **Data**: Fully backward compatible

---

## [1.1.0] - 2025-10-01

### Fixed

- Skill roll formulas display Active Effects bonuses in chat

---

## [1.0.2] - 2025-09-30

### Added

- XP Manager recalculation button
- Recalculation success/failure feedback
- Recalculates XP expenditures from character state

---

## [1.0.1] - 2025-09-29

### Added

**Migration System**

- Automated data structure updates
- Version tracking
- Schema field normalization
- Icon path management

**XP Manager**

- XP management interface (ApplicationV2)
- XP breakdown by category
- Automatic L5R4 cost calculation
- Purchase history with timestamps
- Triangular skill costs
- Progressive trait costs
- Complete audit trail

**Stance Automation**

- Combat stance management
- Active Effects integration
- Mutual exclusion
- Five stances: Attack, Full Attack, Defense, Full Defense, Center
- Automatic bonus application
- Status effect integration

**Active Effects**

- Trait and skill modification
- Transferable effects from Family, School, Advantages, Disadvantages
- Automatic bonus application

**Services Architecture**

- Modular service design
- Dice, Chat, Stance services
- Separation of concerns
- Reduced dice service from 21k+ lines

**Base Actor Sheet**

- Shared PC/NPC functionality
- Consistent UI patterns
- Drag-drop support
- Persistent sorting preferences

**ApplicationV2/DialogV2**

- Foundry v13+ APIs
- XP Manager (ApplicationV2)
- Wound Config (ApplicationV2)
- Roll Dialogs (DialogV2)

**Spell Slots**

- Dice service integration
- Automatic deduction
- Depletion validation

**Localization**

- Six languages (en, es, fr, pt-BR, de, ru)
- Skill names localized

### Enhanced

**Dice System**

- Improved Ten Dice Rule
- Better modifier dialogs
- Enhanced chat cards

**File Organization**

- Flat → modular hierarchy
- documents/, sheets/, services/, apps/, setup/

**Architecture**

- Service-oriented design
- Clear separation of concerns
- Single responsibility principle

### Removed

- PC tabs (single-page scrolling)

---

_Legend of the Five Rings is a trademark of Fantasy Flight Games. This is an unofficial fan-made system._
