/**
 * @module sheets/base-actor-sheet
 * @description The base class of the PC and NPC actor sheets: event delegation on [data-action] elements, Void
 * Points, drag and drop, item create/edit/delete, rolls, Trait adjustment, and sorting, each routed to a handler
 * class in module/sheets/handlers/. Clicks go to _onAction, right-clicks to _onActionContext, and changes to
 * _onActionChange, which the subclasses override; handlers receive the context from _getHandlerContext().
 */
import { SYS_ID } from "../config/constants.js";
import { SORT_COLUMNS, SORT_KEYS } from "../config/sort-keys.js";
import { buildAddedValues } from "../utils/added-values.js";
import { getIconPath } from "../utils/icons.js";
import { T } from "../utils/localization.js";
import { formatInitiativePool } from "../utils/initiative.js";
import { on } from "../utils/dom.js";
import { getSortPrefs } from "../services/sort-preferences.js";
import { activeItemIdsOf, updateActivation } from "../services/effects/activation.js";
import { KeyboardBehaviorMixin } from "../mixins/keyboard-behavior-mixin.js";
import { VoidPointsHandler } from "./handlers/void-points-handler.js";
import { AppLauncherHandler } from "./handlers/app-launcher-handler.js";
import { DragDropHandler } from "./handlers/drag-drop-handler.js";
import { ItemCrudHandler } from "./handlers/item-crud-handler.js";
import { PcAdjustmentHandler } from "./handlers/pc-adjustment-handler.js";
import { PcRollHandler } from "./handlers/pc-roll-handler.js";
import { RestHandler } from "./handlers/rest-handler.js";
import { RollHandler } from "./handlers/roll-handler.js";
import { SortHandler } from "./handlers/sort-handler.js";
import { StanceHandler } from "./handlers/stance-handler.js";
import { TraitHandler } from "./handlers/trait-handler.js";
import { openImageEditor } from "./ui/image-editor.js";
import { TRAIT_DRAG_TYPE } from "./ui/macros.js";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { TextEditor } = foundry.applications.ux;

/**
 * The number fields the actor sheets edit by name, as paths under `system`. Each shows its stored value, and what
 * rules and Active Effects add shows beside it, since a form submits every named field and would write a prepared
 * value into storage (#232).
 * @type {ReadonlyArray<string>}
 */
const SHEET_NUMBER_FIELDS = Object.freeze([
  "armor.armorTn",
  "armor.bonus",
  "armor.reduction",
  "fear.rank",
  "insight.rank",
  "suffered",
  "wealth.koku",
  "wealth.bu",
  "wealth.zeni"
]);

/**
 * The shared base of the L5R4 actor sheets.
 * @abstract
 * @augments {foundry.applications.sheets.ActorSheetV2}
 * @mixes HandlebarsApplicationMixin
 * @mixes KeyboardBehaviorMixin
 */
export class BaseActorSheet extends KeyboardBehaviorMixin(
  HandlebarsApplicationMixin(foundry.applications.sheets.ActorSheetV2)
) {
  /**
   * This class's own options: the "l5r4" class, the "l5r4-actor-sheet" block class the sheet's own styles sit under
   * (scss/sheets/_actor-sheet.scss), and saving each field as it changes. ApplicationV2 merges every
   * class's DEFAULT_OPTIONS up the chain and concatenates arrays [src: client/applications/api/application.mjs:437-484],
   * so a class lists only its own entries; copying the parent's in would repeat them.
   *
   * @type {object}
   */
  static DEFAULT_OPTIONS = {
    classes: ["l5r4", "l5r4-actor-sheet"],
    form: { submitOnChange: true }
  };

  /**
   * The click actions both actor sheets share: each `data-action` value with the step it runs, which gets the sheet,
   * the click, and the element. Each sheet spreads these into its own table and adds its own actions
   * (the actor-sheet exception, docs/code-system/foundry-patterns.md); _onAction looks the action up there.
   *
   * @type {Readonly<Record<string, function(BaseActorSheet, Event, HTMLElement): unknown>>}
   */
  static CLICK_ACTIONS = Object.freeze({
    "apply-healing": (sheet, event, element) =>
      RestHandler.applyHealing(sheet._getHandlerContext(), event, element),
    "update-item-field": (sheet, event, element) => sheet._onInlineItemEdit(event, element),
    "create-item": (sheet, event, element) => sheet._onItemCreate(event, element),
    "delete-item": (sheet, event, element) => sheet._onItemDelete(event, element),
    "edit-item": (sheet, event, element) => sheet._onItemEdit(event, element),
    "expand-item": (sheet, event, element) => sheet._onItemExpand(event, element),
    "expand-section": (sheet, event, element) =>
      ItemCrudHandler.updateSectionCollapsed(sheet._getHandlerContext(), event, element),
    "post-item": (sheet, event, element) => sheet._onItemHeaderToChat(event, element),
    "sort-items": (sheet, event, element) => sheet._onUnifiedSortClick(event, element),
    "adjust-void-ring": (sheet, event, element) =>
      TraitHandler.updateVoidRing(sheet._getHandlerContext(), event, element, +1),
    // The arrows step the Void Ring without Shift, like the Trait arrows (issue #30)
    "increase-void-ring": (sheet, event, element) =>
      TraitHandler.updateVoidRing(sheet._getHandlerContext(), buildShiftClick(event), element, +1),
    "decrease-void-ring": (sheet, event, element) =>
      TraitHandler.updateVoidRing(sheet._getHandlerContext(), buildShiftClick(event), element, -1),
    "roll-skill": (sheet, event, element) => sheet._onSkillRoll(event, element),
    "roll-trait": (sheet, event, element) => sheet._onTraitRoll(event, element),
    "roll-weapon-attack": (sheet, event, element) => sheet._onWeaponAttackRoll(event, element),
    "roll-weapon-damage": (sheet, event, element) =>
      PcRollHandler.rollWeaponDamage(sheet._getHandlerContext(), event, element),
    "cast-spell": (sheet, event, element) =>
      RollHandler.rollClickedSpellCast(sheet._getHandlerContext(), event, element),
    "adjust-spell-slot": (sheet, event, element) =>
      PcAdjustmentHandler.updateSpellSlot(sheet._getHandlerContext(), event, element, +1),
    "toggle-activation": (sheet, _event, element) => {
      const item = sheet.actor.items.get(element.closest("[data-item-id]")?.dataset.itemId);
      return item ? updateActivation(sheet.actor, item) : undefined;
    },
    "adjust-void-points": (sheet, event, element) => sheet._onVoidPointsAdjust(event, element, +1),
    "toggle-movement-type": (sheet, event) =>
      StanceHandler.updateMovementType(sheet._getHandlerContext(), event),
    "open-condition-manager": (sheet, event, element) =>
      AppLauncherHandler.openConditionManager(sheet._getHandlerContext(), event, element),
    "open-combat-config": (sheet, event, element) =>
      AppLauncherHandler.openCombatConfig(sheet._getHandlerContext(), event, element),
    "open-wound-config": (sheet, event, element) =>
      AppLauncherHandler.openWoundConfig(sheet._getHandlerContext(), event, element)
  });

  /**
   * The click actions that write nothing to the actor, so a viewer who does not own it can use them: expand a row or
   * a section, sort a list, which the viewer's own user flags keep (#267), and open an item's sheet, which core shows
   * read-only (patterns/sheets.md rule 6, #201).
   *
   * @type {ReadonlySet<string>}
   */
  static READ_ONLY_ACTIONS = Object.freeze(
    new Set(["edit-item", "expand-item", "expand-section", "sort-items"])
  );

  /**
   * Adds the sort header columns of every list (module/config/sort-keys.js) and each list's stored sort, which the
   * section partials pass to templates/actor/_partials/_sort-header.hbs; the Initiative pool as one string, so
   * the template does no arithmetic (components/initiative-block.md C1); the kata, kiho, and tattoos in effect; and
   * the notes enriched with core's links, `@UUID` references, and inline rolls, which a viewer who cannot edit the
   * actor reads (templates/actor/_partials/_note-section.hbs). Secrets show to a user who can edit it. The named
   * fields show the stored system data, `source`, and what rules and Active Effects add to each number, `added`, so
   * saving any field never writes a prepared value into storage (#232, patterns/sheets.md).
   *
   * @param {object} options - Rendering options
   * @returns {Promise<object>} The context, with `sortColumns`, `sortState`, `initiativeFormula`, `activeItemIds`,
   *   `enriched.notes`, `source`, and `added`
   * @override
   */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.source = this.actor._source.system;
    context.added = buildAddedValues(context.source, this.actor.system, SHEET_NUMBER_FIELDS);
    context.sortColumns = SORT_COLUMNS;
    context.sortState = getSortPrefs(this.actor.id);
    context.initiativeFormula = formatInitiativePool(this.actor.system.initiative, {
      littleTruths: game.settings.get(SYS_ID, "LtException")
    });
    context.activeItemIds = activeItemIdsOf(this.actor);
    context.enriched = {
      notes: await TextEditor.enrichHTML(this.actor.system.notes, {
        secrets: this.isEditable,
        documents: true,
        links: true
      })
    };
    return context;
  }

  /**
   * Lifecycle hook called when the sheet is rendered into the DOM.
   *
   * Sets up event delegation for all user interactions via [data-action] attributes.
   * Ensures event handlers are only bound once per root element to prevent duplicate listeners.
   *
   * **Event Delegation:**
   * - click: Routes to _onAction(action, event, element)
   * - contextmenu: Routes to _onActionContext(action, event, element)
   * - change: Routes to _onActionChange(action, event, element)
   *
   * **Guard Logic:**
   * Tracks bound root element to prevent duplicate event listener registration
   * when sheet re-renders. Binds for every viewer and checks ownership on each event, so a viewer made Owner while
   * the sheet is open gets working controls (#201).
   *
   * **Foundry Lifecycle:**
   * Called automatically by Foundry after template rendering. Always call
   * super._onRender first to ensure parent class setup completes.
   *
   * @param {object} context - Template context data prepared by _prepareContext
   * @param {object} options - Rendering options passed to the sheet
   * @returns {Promise<void>}
   * @override
   */
  async _onRender(context, options) {
    await super._onRender(context, options);
    const root = this.element;
    // Each render draws a new portrait, so its fallback is set up every time; each image takes it once (#245)
    this._setupImageErrorHandling(root);

    if (this._boundRoot === root) {
      return;
    }
    this._boundRoot = root;

    this.#bindActionEvents(root);

    this._setupConditionalCursor(root);
  }

  /**
   * Core disables every control of a sheet the viewer cannot edit
   * [src: client/applications/api/document-sheet.mjs:212-219]; the read-only actions stay pressable, so an Observer
   * can expand a row and open an item (#201).
   *
   * @param {boolean} disabled - Whether core is disabling the controls
   * @override
   */
  _toggleDisabled(disabled) {
    super._toggleDisabled(disabled);
    for (const action of this.constructor.READ_ONLY_ACTIONS) {
      for (const control of this.element.querySelectorAll(`button[data-action="${action}"]`)) {
        control.disabled = false;
      }
    }
  }

  /**
   * Sets up fallback handling for broken actor images.
   *
   * Attaches error event listeners to all [data-actor-image] elements that replace
   * broken images with type-appropriate default icons (pc.webp or npc.webp).
   * Uses data-errorHandled flag to ensure handlers are only attached once.
   *
   * **Implementation:**
   * Prevents multiple error handlers from being attached during re-renders by
   * marking each image with dataset.errorHandled after first attachment.
   *
   * @param {HTMLElement} root - Sheet root element to query for actor images
   */
  _setupImageErrorHandling(root) {
    const actorImages = root.querySelectorAll("[data-actor-image]");
    actorImages.forEach(img => {
      if (!img.dataset.errorHandled) {
        img.dataset.errorHandled = "true";
        img.addEventListener("error", () => {
          const defaultImage =
            this.actor.type === "npc" ? getIconPath("npc.webp") : getIconPath("pc.webp");
          img.src = defaultImage;
        });
      }
    });
  }

  /**
   * Routes a click on a [data-action] element to its step in the sheet class's CLICK_ACTIONS table. Called by the
   * delegated click handler in _onRender; an action the table lacks does nothing.
   *
   * @param {string} action - The data-action attribute value
   * @param {Event} event - The click event
   * @param {HTMLElement} element - The element that was clicked
   * @returns {unknown} What the action's step returns
   */
  _onAction(action, event, element) {
    const actions = this.constructor.CLICK_ACTIONS;
    return Object.hasOwn(actions, action) ? actions[action](this, event, element) : undefined;
  }

  /**
   * Extension point for handling right-click (contextmenu) events on [data-action] elements.
   *
   * Subclasses override this method to implement context menu behaviors.
   * Called by the delegated contextmenu handler in _onRender.
   *
   * @param {string} _action - The data-action attribute value
   * @param {Event} _ev - The contextmenu event
   * @param {HTMLElement} _el - The element that was right-clicked
   */
  _onActionContext(_action, _ev, _el) {
    // Extension point for subclasses
  }

  /**
   * Extension point for handling change events on [data-action] form elements.
   *
   * Subclasses override this method to implement form field change behaviors.
   * Called by the delegated change handler in _onRender.
   *
   * @param {string} _action - The data-action attribute value
   * @param {Event} _ev - The change event
   * @param {HTMLElement} _el - The form element that changed
   */
  _onActionChange(_action, _ev, _el) {
    // Extension point for subclasses
  }

  /* ---------------------------------- */
  /* Shared Void Points Management       */
  /* ---------------------------------- */

  /**
   * Adjusts character Void Points by the specified delta.
   *
   * Delegates to VoidPointsHandler for the actual adjustment logic.
   * Void Points represent moments of enlightened insight and are equal
   * to the character's Void Ring (max 10, clamped to 9 in implementation).
   *
   * **Game Rules:**
   * Characters have Void Points equal to their Void Ring rank. These refresh
   * daily after rest and can be spent to enhance rolls (+1k1), reduce damage,
   * or increase Initiative/Armor TN.
   *
   * @param {Event} event - DOM event triggering the adjustment
   * @param {HTMLElement} element - Element that was interacted with
   * @param {number} delta - Amount to adjust (+1 to spend, -1 to regain)
   * @returns {Promise<void>}
   */
  async _onVoidPointsAdjust(event, element, delta) {
    return VoidPointsHandler.updateVoidPoints(this._getHandlerContext(), event, delta);
  }

  /* ---------------------------------- */
  /* Shared Drag & Drop Handling        */
  /* ---------------------------------- */

  /**
   * Start a drag: a Trait or Ring carries its actor and key for a hotbar macro (module/sheets/ui/macros.js); an item
   * row is core's Item drag data.
   * @param {DragEvent} event
   * @returns {Promise<void>}
   * @override
   */
  async _onDragStart(event) {
    const target = event.currentTarget;
    // The Ring roll carries its key; a Trait's roll button sits in its Trait row with the rank control's key
    const key =
      target.dataset.ringKey ??
      target.closest("[data-trait-block]")?.querySelector("[data-action='adjust-trait']")?.dataset
        .trait ??
      null;
    if (key) {
      event.dataTransfer.setData(
        "text/plain",
        JSON.stringify({ type: TRAIT_DRAG_TYPE, actorUuid: this.actor.uuid, key })
      );
      return;
    }
    return super._onDragStart(event);
  }

  /**
   * The form's data, a blank name kept as the stored one. Core validates the submission after this and refuses a
   * blank name (an Actor's name may not be blank), which would fail every later field edit too, so the name is
   * restored first (#266).
   * @param {SubmitEvent|null} event
   * @param {HTMLFormElement} form
   * @param {FormDataExtended} formData - Form input, a trust boundary
   * @returns {object}
   * @override
   */
  _processFormData(event, form, formData) {
    const data = super._processFormData(event, form, formData);
    if ("name" in data && !String(data.name ?? "").trim()) {
      data.name = this.actor.name;
    }
    return data;
  }

  /**
   * Handles drop events on the sheet. Core's `dropActorSheetData` hook runs first, as core's own `_onDrop` calls it
   * [src: client/applications/sheets/actor-sheet.mjs:257-269], so a module can intercept a drop. An Active Effect is
   * copied onto the actor by core's `_onDropActiveEffect`; items and actors go to DragDropHandler (#267).
   *
   * @param {DragEvent} event - The drop event from Foundry's drag-drop system
   * @returns {Promise<Document|false>} What the drop made, or false
   * @override
   */
  async _onDrop(event) {
    // The drag data is a trust boundary
    const data = foundry.applications.ux.TextEditor.getDragEventData(event);
    if (!data || Hooks.call("dropActorSheetData", this.actor, this, data) === false) {
      return false;
    }
    if (data.type === "ActiveEffect") {
      return this.#onDropEffect(event, data);
    }
    return DragDropHandler.onDrop(this._getHandlerContext(), event, data);
  }

  /**
   * Handles dropping an item onto the sheet.
   *
   * Delegates to DragDropHandler for item-specific drop logic (adding
   * items to inventory, equipment slots, etc.).
   *
   * @param {DragEvent} event - The drop event
   * @param {object} data - Dropped item data from Foundry drag-drop system
   * @returns {Promise<void>}
   */
  async _onDropItem(event, data) {
    return DragDropHandler.onItemDrop(this._getHandlerContext(), event, data);
  }

  /**
   * Handles dropping an actor onto the sheet.
   *
   * Delegates to DragDropHandler for actor-specific drop logic.
   *
   * @param {DragEvent} event - The drop event
   * @param {object} data - Dropped actor data from Foundry drag-drop system
   * @returns {Promise<void>}
   */
  async _onDropActor(event, data) {
    return DragDropHandler.onActorDrop(this._getHandlerContext(), event, data);
  }

  /* ---------------------------------- */
  /* Shared Image Editing                */
  /* ---------------------------------- */

  /**
   * Opens the image editor for the actor's portrait.
   *
   * Delegates to openImageEditor utility to show Foundry's FilePicker
   * configured for actor image selection.
   *
   * @param {Event} event - DOM event triggering the image edit
   * @returns {Promise<void>}
   */
  async _onEditImage(event) {
    event?.preventDefault?.();
    return openImageEditor(this.actor, this.position);
  }

  /* ---------------------------------- */
  /* Shared Item CRUD Operations         */
  /* ---------------------------------- */

  /**
   * Creates a new item on the actor.
   *
   * Delegates to ItemCrudHandler to handle item creation from templates
   * or defaults. Item type is determined from element's data attributes.
   *
   * @param {Event} event - DOM event triggering item creation
   * @param {HTMLElement} element - Element containing item type in data attributes
   * @returns {Promise<void>}
   */
  async _onItemCreate(event, element) {
    return ItemCrudHandler.create(this._getHandlerContext(), event, element);
  }

  /**
   * Opens the item sheet for editing an embedded item.
   *
   * Delegates to ItemCrudHandler to show the item's configuration sheet.
   * Item ID is extracted from element's data attributes.
   *
   * @param {Event} event - DOM event triggering item edit
   * @param {HTMLElement} element - Element containing item ID in data attributes
   * @returns {void}
   */
  _onItemEdit(event, element) {
    return ItemCrudHandler.openItemSheet(this._getHandlerContext(), event, element);
  }

  /**
   * Deletes an embedded item from the actor.
   *
   * Delegates to ItemCrudHandler to handle deletion with confirmation.
   * Item ID is extracted from element's data attributes.
   *
   * @param {Event} event - DOM event triggering item deletion
   * @param {HTMLElement} element - Element containing item ID in data attributes
   * @returns {Promise<void>}
   */
  async _onItemDelete(event, element) {
    return ItemCrudHandler.deleteItem(this._getHandlerContext(), event, element);
  }

  /**
   * Toggles expansion state of an item in the sheet's item list.
   *
   * Delegates to ItemCrudHandler to show/hide extended item details.
   * Uses data attributes or local state to track expansion.
   *
   * @param {Event} event - DOM event triggering item expansion toggle
   * @param {HTMLElement} element - Element containing item ID in data attributes
   * @returns {void}
   */
  _onItemExpand(event, element) {
    return ItemCrudHandler.updateItemExpanded(this._getHandlerContext(), event, element);
  }

  /**
   * Handles inline editing of item properties in the sheet.
   *
   * Delegates to ItemCrudHandler for updating item properties in place
   * from form fields in the sheet without opening the full item sheet.
   *
   * @param {Event} event - DOM change event from inline edit field
   * @param {HTMLElement} element - Form element containing new value
   * @returns {Promise<void>}
   */
  async _onInlineItemEdit(event, element) {
    return ItemCrudHandler.updateItemField(this._getHandlerContext(), event, element);
  }

  /**
   * Posts an item's header information to chat.
   *
   * Delegates to ItemCrudHandler to create a chat message displaying
   * the item's name, type, and basic information. Useful for showing
   * weapons, spells, or equipment to other players.
   *
   * @param {Event} ev - DOM event triggering chat post
   * @param {HTMLElement} el - Element containing item ID in data attributes
   * @returns {Promise<void>}
   */
  async _onItemHeaderToChat(ev, el) {
    return ItemCrudHandler.toChat(this._getHandlerContext(), ev, el);
  }

  /* ---------------------------------- */
  /* Shared Roll Methods                 */
  /* ---------------------------------- */

  /**
   * Initiates a skill roll.
   *
   * Delegates to RollHandler to construct and evaluate a skill roll using
   * the (Skill + Trait)k(Trait) formula from L5R4 rules.
   *
   * **Game Rules:**
   * Skill rolls use XkY notation where X = Skill rank + Trait rank and
   * Y = Trait rank. Dice explode on 10s.
   *
   * @param {Event} event - DOM event triggering the roll
   * @param {HTMLElement} element - Element containing skill/trait info in data attributes
   * @returns {Promise<ChatMessage|null|undefined>} The roll's chat message
   */
  _onSkillRoll(event, element) {
    return RollHandler.rollClickedSkill(this._getHandlerContext(), event, element);
  }

  /**
   * Initiates an attack roll.
   *
   * Delegates to RollHandler to construct an attack roll (usually a weapon
   * skill roll against opponent's Armor TN).
   *
   * **Game Rules:**
   * Attack rolls use weapon skills paired with Agility or other traits.
   * Success determined by meeting/exceeding target's Armor TN (Reflexes × 5 + 5 + armor).
   *
   * @param {Event} event - DOM event triggering the roll
   * @param {HTMLElement} element - Element containing attack info in data attributes
   * @returns {Promise<ChatMessage|null|undefined>} The roll's chat message
   */
  _onAttackRoll(event, element) {
    return RollHandler.rollNpcAttack(this._getHandlerContext(), event, element);
  }

  /**
   * Initiates a weapon-specific attack roll.
   *
   * Delegates to RollHandler for weapon attack with item-specific modifiers
   * and properties (weapon skill, damage, special abilities).
   *
   * @param {Event} event - DOM event triggering the roll
   * @param {HTMLElement} element - Element containing weapon item ID in data attributes
   * @returns {Promise<ChatMessage|null|undefined>} The roll's chat message
   */
  _onWeaponAttackRoll(event, element) {
    return RollHandler.rollClickedWeaponAttack(this._getHandlerContext(), event, element);
  }

  /**
   * Initiates a damage roll.
   *
   * Delegates to RollHandler to roll weapon damage (DR + Strength for melee).
   *
   * **Game Rules:**
   * Melee damage = (Weapon DR + Strength)kKeep. For example, a katana
   * (3k2) wielded with Strength 3 rolls 6k2 damage.
   *
   * @param {Event} event - DOM event triggering the roll
   * @param {HTMLElement} element - Element containing weapon/damage info in data attributes
   * @returns {Promise<ChatMessage|null|undefined>} The roll's chat message
   */
  _onDamageRoll(event, element) {
    return RollHandler.rollNpcDamage(this._getHandlerContext(), event, element);
  }

  /**
   * Initiates a raw trait roll.
   *
   * Delegates to RollHandler to roll XkX where X = trait rank. Trait rolls
   * are used for tests of raw ability without skill training.
   *
   * **Game Rules:**
   * Trait rolls use XkX notation where both rolled and kept dice equal
   * the trait rank. Used for raw ability checks (resisting, holding breath, etc.).
   *
   * @param {Event} event - DOM event triggering the roll
   * @param {HTMLElement} element - Element containing trait info in data attributes
   * @returns {Promise<ChatMessage|null|undefined>} The roll's chat message
   */
  _onTraitRoll(event, element) {
    return RollHandler.rollClickedTrait(this._getHandlerContext(), event, element);
  }

  /**
   * Handles trait rank click - rolls trait or adjusts rank based on Shift key.
   *
   * Delegates to TraitHandler for trait roll or rank adjustment logic.
   *
   * **Without Shift Key:**
   * Performs a trait roll (XkX where X = trait rank) via TraitHandler/RollHandler.
   * This allows quick trait rolls by clicking the trait rank.
   *
   * **With Shift Key:**
   * Increments or decrements the specified trait rank, clamping to valid
   * range (0-10). Shift key acts as a safety mechanism against accidental adjustments.
   *
   * **Game Rules:**
   * Traits (Stamina, Willpower, Strength, Perception, Agility, Intelligence,
   * Reflexes, Awareness) have ranks from 1-10. Normal humans start at rank 2.
   * Advancement cost = 4 × new rank XP (e.g., 2→3 costs 12 XP).
   *
   * @param {Event} event - DOM event (shiftKey determines roll vs adjust behavior)
   * @param {HTMLElement} element - Element with data-trait attribute
   * @param {number} delta - Direction to adjust (+1 to increase, -1 to decrease)
   * @returns {Promise<void>}
   */
  async _onTraitAdjust(event, element, delta) {
    return TraitHandler.updateTraitRank(this._getHandlerContext(), event, element, delta);
  }

  /* Sorting System -------------------------------------------------------- */

  /**
   * Handles click on a sort header to change sort field/direction.
   *
   * Delegates to SortHandler to toggle sort field or reverse direction,
   * then triggers sheet re-render to display sorted list.
   *
   * @param {Event} event - DOM click event on sort header
   * @param {HTMLElement} element - Sort header element with data attributes
   * @returns {Promise<void>}
   */
  async _onUnifiedSortClick(event, element) {
    return SortHandler.updateSortPref(event, element, {
      actorId: this.actor.id,
      getAllowedKeys: scope => this._getAllowedSortKeys(scope),
      renderSheet: () => this.render()
    });
  }

  /**
   * Returns the sort keys a list accepts: its sort header's keys (module/config/sort-keys.js), so a stored or
   * clicked key is one the header offers.
   *
   * @param {string} scope - Sort scope identifier (e.g., "skills", "items"), read from the header's data-scope
   * @returns {readonly string[]} The list's sort keys; "name" alone for a scope the config does not name
   */
  _getAllowedSortKeys(scope) {
    return SORT_KEYS[scope] ?? ["name"];
  }

  /* Helper Methods -------------------------------------------------------- */

  /**
   * Constructs a context object for handler delegation.
   *
   * Creates a standardized context passed to all handler classes, providing
   * them with access to the actor, sheet element, and sheet class name without
   * coupling handlers to sheet implementation details.
   *
   * **Handler Pattern:**
   * This context object is the primary interface between sheets and handlers.
   * Handlers should only access sheet state through this context, not by
   * storing sheet references.
   *
   * @returns {{actor: L5R4Actor, element: HTMLElement, sheetClassName: string}} Handler context: the actor
   *   document, the sheet's root element, and the class name for logging
   */
  _getHandlerContext() {
    return {
      actor: this.actor,
      element: this.element,
      sheetClassName: this.constructor.name
    };
  }

  /**
   * Closes the sheet and performs cleanup.
   *
   * Clears the bound root element reference to allow fresh event binding
   * if the sheet is reopened. Delegates to parent class for standard
   * Foundry close behavior (save position, remove from DOM, etc.).
   *
   * **Foundry Lifecycle:**
   * Called when user closes sheet or by Application API. Always call
   * super.close to ensure proper cleanup chain execution.
   *
   * @param {object} [options={}] - Options passed to Application.close
   * @returns {Promise<void>}
   * @override
   */
  async close(options = {}) {
    // Clear bound root to allow fresh event delegation on reopen
    this._boundRoot = null;
    return super.close(options);
  }

  /**
   * Route click, right-click, and change on any [data-action] element to _onAction, _onActionContext, and
   * _onActionChange, and a click on the portrait to the image editor, for the actor's owner; a viewer who does not
   * own it gets the read-only clicks alone. An owner's right-click menu is suppressed.
   * @param {HTMLElement} root - The sheet's root element
   */
  #bindActionEvents(root) {
    on(root, "click", {
      selector: "[data-edit='img']",
      handler: ev => this.actor.isOwner && this._onEditImage(ev)
    });

    on(root, "click", {
      selector: "[data-action]",
      handler: (ev, el) => {
        const action = el.dataset.action;
        if (this.actor.isOwner || this.constructor.READ_ONLY_ACTIONS.has(action)) {
          this._onAction(action, ev, el);
        }
      }
    });

    on(root, "contextmenu", {
      selector: "[data-action]",
      handler: (ev, el) => {
        if (this.actor.isOwner) {
          ev.preventDefault();
          this._onActionContext(el.dataset.action, ev, el);
        }
      },
      capture: true
    });

    on(root, "change", {
      selector: "[data-action]",
      handler: (ev, el) => this.actor.isOwner && this._onActionChange(el.dataset.action, ev, el)
    });
  }

  /**
   * An Active Effect dropped on the sheet, copied onto the actor by core (its owner only, never onto the actor it is
   * on); one that resolves to nothing, or a viewer who does not own the actor, is told so (#267).
   * @param {DragEvent} event
   * @param {object} data - The drag data
   * @returns {Promise<ActiveEffect|false>}
   */
  async #onDropEffect(event, data) {
    const effect = await foundry.utils
      .getDocumentClass("ActiveEffect")
      .fromDropData(data)
      .catch(() => null);
    if (!effect) {
      ui.notifications?.warn(T("l5r4.ui.notifications.dropNotFound"));
      return false;
    }
    if (!this.actor.isOwner) {
      ui.notifications?.warn(T("l5r4.ui.notifications.noPermission"));
      return false;
    }
    return (await this._onDropActiveEffect(event, effect)) ?? false;
  }
}

/**
 * A click stand-in that counts as a Shift-click, for the arrows that step a value without Shift; preventing its
 * default prevents the real click's.
 * @param {Event} event - The real click
 * @returns {{preventDefault: function(): void, shiftKey: true}}
 */
function buildShiftClick(event) {
  return { preventDefault: () => event.preventDefault(), shiftKey: true };
}
