# Vex UI → VFloat Migration Plan

> **Target dependency:** `v-float` (`^0.15.1`, already declared in `packages/core/package.json`)  
> **Scope:** `@vex-ui/core` (`packages/core/src/components/*` and `packages/core/src/composables/*`)  
> **Verification toolchain:** Vite Plus (`vp check`, `vp test`, `vp build`, `vp dev`)  
> **Execution & Verification Runbook:** [vfloat-migration-tasks.md](./vfloat-migration-tasks.md)

---

## 1. Executive Summary

`@vex-ui/core` currently has a fragmented mix of **hand-rolled floating/interaction logic**, **broken legacy `@floating-ui/*` imports** (e.g., `@floating-ui/vue` and `@floating-ui/dom`, neither of which is a direct dependency in `packages/core/package.json`), **unexported or stubbed composables** (`useFloating`, `useArrow`, `useClickOutside`, `useEscapeKey`, `useLayer`), and a **partially started `Combobox` migration** targeting an outdated `v-float` API (`useFloating`, `FloatingContext`) that no longer exists in `v-float@0.15.1`.

Meanwhile, `packages/core/src/components/index.ts` currently exports only `Accordion*` and `Primitive`, giving us a clean runway to migrate and re-enable each floating component systematically without breaking consumers.

This plan migrates all floating positioning, trigger interactions, layering/dismissal, focus management, ARIA synchronization, and popup keyboard navigation onto **`v-float@0.15.1`**'s composite `FloatingNode` architecture.

---

## 2. Migration Methodologies

This migration applies four established software engineering methodologies to eliminate "big-bang rewrite" risk:

| Methodology | How It Applies Here |
| --- | --- |
| **Strangler Fig Pattern** | Replace legacy positioning/interaction code slice-by-slice behind each component's public API. Components remain unexported in `packages/core/src/components/index.ts` until they pass all quality gates, then get promoted one by one. |
| **Anti-Corruption Layer (ACL)** | `v-float@0.15.1` is pre-1.0 (its `README.md` notes breaking changes can land without deprecation windows). We isolate shared Vex conventions (e.g., `Primitive` DOM ref extraction, `autoMinWidth`/`matchWidth` presets, disabled gating) in small internal helpers rather than duplicating raw wiring in every SFC. |
| **Contract-First / Characterization Testing** | Before rewriting a component, capture its public props, slots, emits, ARIA contract, and keyboard/pointer behavior in Vitest Browser tests (`*.browser.test.ts` via Playwright, following `Accordion.browser.test.ts`). The migration is only complete when the contract suite passes. |
| **Dependency-Ordered Bottom-Up Waves** | Migrate from simplest standalone floating surface (`Tooltip`) → triggered overlay (`Dropdown`) → hierarchical composite (`Menu`) → virtual-focus input widgets (`Combobox`, `Autocomplete`) → modal layering (`Dialog`), ending with dead-code removal. |

```mermaid
flowchart LR
  P0["Phase 0: Baseline & ADRs"] --> P1["Phase 1: ACL & Shared Patterns"]
  P1 --> W1["Wave 1: Tooltip"]
  W1 --> W2["Wave 2: Dropdown & Floating.vue"]
  W2 --> W3["Wave 3: Menu (Nested Hierarchy)"]
  W3 --> W4["Wave 4: Combobox & Autocomplete"]
  W4 --> W5["Wave 5: Dialog (Modal Layering)"]
  W5 --> P7["Phase 7: Decommission & Hardening"]
```

---

## 3. Current State Audit (Baseline)

### 3.1 Component Inventory

| Component | Current Files | Current Floating / Interaction Mechanism | Gaps / Broken State | Target Complexity |
| --- | --- | --- | --- | --- |
| **Floating** | `components/floating/Floating.vue`, `Floating.scss` | Direct `@floating-ui/vue` (`useFloating`), `@vueuse/core` (`onClickOutside`), manual 25ms hover timeout | `@floating-ui/vue` not in `package.json`; duplicates `v-float` role | **Low** (Retire or thin-wrap) |
| **Tooltip** | `components/tooltip/Tooltip.vue`, `Tooltip.scss` | Imports missing `useFloating`, `useArrow`, `arrowMiddleware` from `@/composables`, types from `@floating-ui/vue`; custom `TriggerVNode` `cloneVNode`; manual `setTimeout` delay | Broken imports; manual hover/focus listeners; missing Escape dismissal | **Low** |
| **Dropdown** | `components/dropdown/Dropdown.vue`, `Dropdown.scss`, `DropdownItem.vue` | Imports missing `useFloating`, `useInjectRef` from `@/composables`, types from `@floating-ui/vue`; calls `useDelayedOpen` with mismatched object signature; `onClickOutside` | Broken imports; mismatched `useDelayedOpen` signature; no `useEscapeKey` layer coordination | **Medium** |
| **Menu** | `components/menu/Menu.vue`, `MenuTrigger.vue`, `MenuDropdown.vue`, `MenuDropdownItem.vue`, `MenuGroup.vue`, `context.ts` | Imports missing `useFloating`, `useClickOutside`, `useEscapeKey`, `createCollection` from `@/composables`, `Placement` from `@floating-ui/dom`; uses `useListHighlight`; manual 25ms hover debounce; stale `context.ts` | Broken imports; no nested submenu tree; `useListHighlight` lacks `focusOnHover`, `onEnter`/`onExit`, RTL submenu exit, and typeahead | **High** |
| **Combobox** | `components/combobox/Combobox.vue`, `ComboboxDropdown.vue`, `ComboboxInput.vue`, `ComboboxListbox.vue`, `ComboboxListItem.vue` | Imports outdated `v-float` API (`useFloating`, `FloatingContext`, `UseFloatingOptions`, `useClick(..., { outsideClick, onOutsideClick })`); manual `useKeyIntent` + `MutationObserver` + `scrollIntoView` | Does not type-check against `v-float@0.15.1`; `Combobox.cy.tsx` uses Cypress instead of Vitest Browser | **High** |
| **Autocomplete** | `components/autocomplete/Autocomplete.vue`, `AutocompleteInput.vue`, `AutocompleteList.vue`, `AutocompleteListItem.vue` | Imports missing `useFloating`, `useClickOutside`, `useEscapeKey` from `@/composables`, `Placement` from `@floating-ui/dom`; uses `useListHighlight` + inline typeahead | Broken imports; overlaps heavily with `Combobox`; `Autocomplete.spec.ts` uses `@vue/test-utils` (`AutocompletePanel` vs `AutocompleteList` mismatch) | **High** |
| **Dialog** | `components/dialog/Dialog.vue`, `Dialog.scss` | Direct `focus-trap` (`createFocusTrap`), manual `Escape` `keydown`, manual body scroll lock | Does not share LIFO Escape / overlay stack with floating popovers/menus | **Medium** |
| **ChipGroup** *(Non-floating)* | `components/chip/ChipGroup.vue` | Uses `@/composables` `useRovingFocus` & `createCollection` | Inline widget (not floating). Keep out of `v-float` unless `useRovingFocus` needs consolidation later | **Out of scope** |

### 3.2 Hand-Rolled Composables Disposition Matrix

| Local Composable (`packages/core/src/composables/`) | Current Role | Action | Replacement in `v-float@0.15.1` |
| --- | --- | --- | --- |
| `dismissible-layer.ts` (`useLayer`) | Commented-out stub for layer stack, click-outside, Escape | **Remove** | `useFloatingNode` tree + `useOutsideClick` + `useEscapeKey` |
| `dropdown.ts` (`useDropdownAria`) | Syncs `aria-expanded`, `aria-controls`, `aria-haspopup`, `aria-activedescendant` | **Remove** | `useRole` + `useAriaActivedescendant` |
| `list-highlight.ts` (`useListHighlight`) | Arrow/Home/End index navigation via `useKeyIntent` | **Remove** *(once `Menu` & `Autocomplete` migrate)* | `useRovingFocus` (menus) / `useAriaActivedescendant` (combobox/autocomplete) |
| `useTypeAhead.ts` (`useTypeAhead`) | Buffered character prefix matching | **Remove** | `useTypeahead` |
| `delayed-open.ts` (`useDelayedOpen`) | Debounced `show()` / `hide()` timers | **Deprecate for hover** *(keep only if non-floating components need generic timers)* | `useHover` (`delay: { open, close }`, `restMs`) |
| `focus-trap.ts` (`useFocusTrap`) | Wraps `focus-trap` package | **Replace for Dialog/Popovers** | `useFocusTrap` from `v-float` (also evaluate dropping `focus-trap` dependency in Phase 7) |
| `collection.ts` (`useCollection`) | Legacy UID-based element registry | **Deprecate** | `use-collection.ts` (`useCollection<T>()`, already used by `Accordion`) or `ref<Array<HTMLElement \| null>>([])` for `v-float` |
| `roving-focus.ts` & `key-intent.ts` | Standalone roving focus for non-floating groups (`ChipGroup`) | **Keep** *(scoped to non-floating widgets)* | `v-float` `useRovingFocus` requires a `FloatingNode` |
| `body-scrollbar.ts` (`useBodyScrollbar`) | Reference-counted `document.body` scroll lock | **Keep** | Not provided by `v-float`; pair with `Dialog` |
| `id.ts`, `context.ts`, `controllable-state.ts`, `selection-group.ts`, `render-as-child.ts`, `event-listener.ts`, `v-model.ts` | Core Vue utilities | **Keep** | Complementary to `v-float` |

---

## 4. Target Architecture with `v-float@0.15.1`

`v-float` centers on a **single shared `FloatingNode`** per floating surface (`useFloatingNode`), rather than independent `useFloating` calls. Every interaction, positioning, ARIA, and keyboard composable attaches to that `FloatingNode`:

```mermaid
flowchart TB
  Node["useFloatingNode({ anchorEl, floatingEl, arrowEl?, open?, parent?, provide? })"]
  Node --> Pos["Positioning: usePosition / useArrow / useClientPoint"]
  Node --> Int["Interactions: useClick / useHover / useFocus"]
  Node --> Dis["Dismissal & Focus: useOutsideClick / useEscapeKey / useFocusTrap"]
  Node --> Aria["Semantics: useRole"]
  Node --> Nav["Keyboard Nav: useRovingFocus / useAriaActivedescendant / useTypeahead"]
```

### Key Capability Mapping

| Concern | Hand-Rolled / Legacy | `v-float@0.15.1` API |
| --- | --- | --- |
| Shared state & tree hierarchy | Manual `provide`/`inject` + `parentMenu`/`submenus` arrays | `useFloatingNode({ anchorEl, floatingEl, arrowEl, open, parent, provide })` |
| Positioning & collision | `useFloating` + manual `[offset(), flip(), shift()]` | `usePosition(node, { placement, strategy, transform, middlewares: { offset, flip, shift, matchWidth, size, arrow } })` |
| Arrow coordinates | Custom `useArrow` + `arrowMiddleware` | `useArrow(node, { offset, padding, applyStyles })` |
| Hover & safe corridor | `mouseenter`/`mouseleave` + `setTimeout(..., 25)` | `useHover(node, { delay, restMs, safePolygon, mouseOnly })` |
| Click & touch handling | `click`/`pointerdown` listeners | `useClick(node, { event, toggle, ignoreMouse, ignoreKeyboard, ignoreTouch })` |
| Focus open/close | `focus`/`blur` listeners | `useFocus(node, { requireFocusVisible, ignoreFocusOut })` |
| Outside click | `@vueuse/core` `onClickOutside` (breaks across teleported submenus) | `useOutsideClick(node, { ignoreScrollbar, shouldIgnore, onOutsideClick })` *(tree-aware via `node.contains()`)* |
| Escape key | Missing `useEscapeKey` / stubbed `useLayer` | `useEscapeKey(node, { preventDefault, onEscape })` *(IME-safe, LIFO, leaf-first tree unwinding)* |
| ARIA sync | `useDropdownAria` / manual `setAttribute` | `useRole(node, { role, labelledBy, describedBy, controls, modal, listRef, itemRole, ... })` |
| Menu roving focus | `useListHighlight` + manual `watch(highlightedIndex)` | `useRovingFocus(node, { elementsList, orientation, loop, focusOnHover, onSelect, onEnter, onExit })` |
| Combobox virtual focus | Manual `useKeyIntent` + `scrollIntoView` + ID lookup | `useAriaActivedescendant(node, { targetEl, containerEl, elementsList, orientation, scrollIntoView, onSelect })` |
| Typeahead | `useTypeAhead` / inline string buffer | `useTypeahead(node, { items, target, resetMs })` |

---

## 5. Architecture Decision Records (ADRs)

Resolve and lock these five decisions in **Phase 0** before editing components:

1. **ADR-1 — Retire `Floating.vue` as a public wrapper component (or keep as internal-only).**
   - *Recommendation:* Deprecate/remove `components/floating/Floating.vue`. `v-float` composables already provide the headless floating primitive without forcing an extra DOM wrapper or prop-drilling layer. If users need a generic popover later, ship a dedicated `Popover` component built on `v-float`.
2. **ADR-2 — Standardize DOM ref extraction with `Primitive` (`elementRef` / `asChild`).**
   - *Problem:* `Tooltip.vue` (`cloneVNode`), `Dropdown.vue` (`useInjectRef`), and `MenuTrigger.vue` (`ref="triggerEl"` on `<Primitive>`) all extract trigger DOM refs differently. Passing `ref="el"` to `<Primitive>` binds the component instance `{ el }`, not the `HTMLElement`, whereas `v-float` requires `Ref<HTMLElement | null>`.
   - *Recommendation:* Standardize on passing `:element-ref="setAnchorEl"` (or `<Primitive as-child>` + slot `{ props, elementRef }`) and a tiny shared `resolveElementRef` helper so `anchorEl` and `floatingEl` are always real `HTMLElement | null` refs.
3. **ADR-3 — Standardize style application (`applyStyles: false` vs `true`).**
   - *Recommendation:* Use `usePosition(node, { ..., applyStyles: false })` and bind `:style="styles"` explicitly in templates (and `:style="arrowStyles"` with `applyStyles: false` in `useArrow`)—**or** pick `applyStyles: true` consistently everywhere. Explicit `:style="styles"` is easier to inspect in Vue DevTools, plays cleanly with SSR/hydration and `v-bind="$attrs"`, and avoids imperative style mutations colliding with `Transition` / `motion-v`.
4. **ADR-4 — Mount lifecycle (`v-if` vs `v-show`) with `Teleport` and `Transition`.**
   - *Recommendation:* Default to `v-if="node.open.value"` inside `<Teleport to="body">` + `<Transition>` for dropdowns/menus/comboboxes so unmounted panels consume zero `autoUpdate` observers or DOM listeners when closed. Reserve `v-show` only where DOM preservation is explicitly needed (e.g., CSS-only transitions that require persistent nodes).
5. **ADR-5 — Consolidate `Autocomplete` and `Combobox` (or clarify boundary).**
   - *Observation:* `Autocomplete` and `Combobox` implement nearly identical `role="combobox"` + `role="listbox"` + `aria-activedescendant` patterns.
   - *Recommendation:* Decide before Wave 4 whether `Autocomplete` remains a higher-level opinionated wrapper around `Combobox` (filtering/display) or a separate component. Either way, share the `v-float` node + `useAriaActivedescendant` pattern.

---

## 6. Phased Execution Plan

### Phase 0: Baseline Audit, Toolchain Hygiene & Contracts

**Goal:** Establish a clean type-check/test baseline and lock down component contracts.

- [ ] **0.1** Confirm `packages/core/package.json` has no `@floating-ui/vue` or `@floating-ui/dom` direct imports left unflagged; verify `v-float` is exported/typed cleanly via `vp check`.
- [ ] **0.2** Inspect `packages/core/src/composables/__tests__/escape-key.test.ts` (currently imports removed `useEscapeKey`) and legacy Cypress/unit tests (`Alert.cy.ts`, `Combobox.cy.tsx`, `Autocomplete.spec.ts`); align test file naming with `packages/core/vite.config.ts` (`*.unit.test.ts` and `*.browser.test.ts`).
- [ ] **0.3** Document and approve ADRs 1–5 above.
- [ ] **0.4** Verify baseline runs of:
  - `vp check`
  - `vp test`

**Exit Gate:** ADRs signed off; baseline `vp test` runs cleanly for currently exported components (`Accordion`, `Primitive`).

---

### Phase 1: Foundation & Anti-Corruption Layer (ACL)

**Goal:** Create minimal, well-typed internal helpers in `packages/core/src/composables/` (internal or selectively exported) so every migrated component handles Vex-specific gaps uniformly.

- [ ] **1.1 Trigger & Floating Ref Helper (`resolveElement` / `useElementRef`)**
  - Handle `Element | ComponentPublicInstance | null` (unwrapping `Primitive`'s exposed `.el` or `$el`) so `anchorEl` and `floatingEl` passed to `useFloatingNode` are guaranteed `Ref<HTMLElement | null>`.
  - Support slot-based triggers (`<Tooltip>`, `<Dropdown>`) cleanly without ad-hoc `cloneVNode` hacks where `Primitive as-child` or a shared slot-clone helper works.
- [ ] **1.2 Middleware Preset Helper (Internal)**
  - Encapsulate common Vex defaults: `offset`, `flip: true`, `shift: { padding: 8 }`, and `matchWidth` (replacing Vex's custom `autoMinWidth` `size` middleware—note: check whether Vex wants `minWidth = reference.width` vs exact `width = reference.width` via `v-float`'s `matchWidth` or `size` middleware).
- [ ] **1.3 Open-State & Disabled Guard Pattern**
  - Document the standard pattern for wiring `useControllableState` / `defineModel<boolean>` into `useFloatingNode({ open })`, ensuring `disabled` / `readonly` props disable `usePosition`, `useClick`, `useHover`, and `useFocus` via `enabled: () => !props.disabled`.

**Exit Gate:** Internal helpers covered by `*.unit.test.ts` and passing `vp check`.

---

### Phase 2: Wave 1 — `Tooltip` (Standalone Hover/Focus Surface)

**Goal:** Validate the `v-float` end-to-end integration on the simplest standalone component.

- **Files:** `packages/core/src/components/tooltip/Tooltip.vue`, `Tooltip.scss`, `index.ts`
- **Migration Mapping:**
  - Create node: `useFloatingNode({ anchorEl: triggerEl, floatingEl: tooltipEl, arrowEl, open: isTooltipVisible })`
  - Positioning: `usePosition(node, { placement: () => p.placement, strategy: () => p.strategy, middlewares: () => ({ offset: 8, flip: true, shift: { padding: 8 }, ...(p.autoMinWidth ? { size: ... } : {}) }) })`
  - Arrow: `useArrow(node, { offset: "-4px" })` (controlled by `!p.hideArrow`)
  - Interactions:
    - `useHover(node, { delay: () => ({ open: p.openDelay, close: 0 }), mouseOnly: false })`
    - `useFocus(node, { requireFocusVisible: true })`
    - `useEscapeKey(node)` *(accessibility improvement over current implementation)*
  - ARIA: `useRole(node, { role: "tooltip" })` (syncs `role="tooltip"` and `aria-describedby` / trigger relationship; verify `Tooltip`'s specific `aria-describedby` contract vs `useRole`'s default `aria-controls` — if `useRole` sets `aria-controls`, pass `controls: false` and bind `aria-describedby` explicitly on the trigger!).
  - Expose: Keep `open`, `close`, and `[EXPOSED_EL]: triggerEl` via `defineExpose`.
- **Tests (`packages/core/src/components/tooltip/__tests__/Tooltip.browser.test.ts`):**
  - [ ] Renders trigger without mounting tooltip content while closed.
  - [ ] Opens on hover (respecting `openDelay`) and keyboard focus; closes on pointer leave, blur, and `Escape`.
  - [ ] Positions relative to trigger and flips on viewport collision.
  - [ ] Positions arrow when `hideArrow` is false; hides arrow when `hideArrow` is true.
  - [ ] Verifies `role="tooltip"` and `aria-describedby` linkage.
- **Export:** Re-export `Tooltip` from `packages/core/src/components/index.ts`.

**Exit Gate:** `vp check` + `vp test` (Playwright browser tests pass) + `apps/playground` manual check.

---

### Phase 3: Wave 2 — `Dropdown` & `Floating.vue` Resolution

**Goal:** Migrate click/hover-triggered generic dropdown panels and retire `Floating.vue`.

- **Files:** `packages/core/src/components/dropdown/Dropdown.vue`, `DropdownItem.vue`, `Dropdown.scss`, `index.ts`; `packages/core/src/components/floating/*`
- **Migration Mapping (`Dropdown.vue`):**
  - Node: `useFloatingNode({ anchorEl: triggerEl, floatingEl: dropdownEl, open: isDropdownOpen })`
  - Positioning: `usePosition(node, { placement: () => p.placement, strategy: () => p.strategy, middlewares: ... })` (honoring `p.offset` and `p.autoMinWidth`).
  - Interactions:
    - `useClick(node, { enabled: () => p.triggerOn === "click" && !p.disabled })`
    - `useHover(node, { enabled: () => p.triggerOn === "hover" && !p.disabled, delay: () => ({ open: p.openDelay, close: p.closeDelay }) })`
    - `useOutsideClick(node, { enabled: () => p.triggerOn === "click" })`
    - `useEscapeKey(node)`
  - ARIA: `useRole(node, { role: () => p.role, controls: true })` (replaces manual `setAttribute` watchers).
  - Keyboard: Verify `ArrowDown`/`ArrowUp`/`Enter`/`Space` open behavior and `emit("open", e)` + focus return to `triggerEl` on `Escape`.
- **Retire `Floating.vue` (per ADR-1):**
  - [ ] Confirm zero remaining imports of `components/floating`.
  - [ ] Remove `packages/core/src/components/floating/` directory.
- **Tests (`packages/core/src/components/dropdown/__tests__/Dropdown.browser.test.ts`):**
  - [ ] Click mode opens/toggles, dismisses on outside click and `Escape`, restores focus to trigger.
  - [ ] Hover mode respects `openDelay` / `closeDelay` and stays open while pointer moves onto dropdown.
  - [ ] `disabled` prevents opening via pointer or keyboard.
  - [ ] `teleport` toggles `Teleport` target cleanly.
  - [ ] `aria-expanded`, `aria-haspopup`, `aria-controls`, and `aria-labelledby` match contract.
- **Export:** Re-export `Dropdown`, `DropdownItem` from `packages/core/src/components/index.ts`.

**Exit Gate:** `vp check` + `vp test` pass with zero `@floating-ui/*` imports in `dropdown/` or `floating/`.

---

### Phase 4: Wave 3 — `Menu` (Composite Hierarchy, Roving Focus & Typeahead)

**Goal:** Showcase `v-float`'s biggest win: nested submenus, tree-aware outside-click/Escape unwinding, roving focus, and typeahead.

- **Files:** `packages/core/src/components/menu/Menu.vue`, `MenuTrigger.vue`, `MenuDropdown.vue`, `MenuDropdownItem.vue`, `MenuGroup.vue`, `index.ts` (and remove stale `context.ts` if unused)
- **Migration Mapping:**
  - **`Menu.vue`:**
    - Holds `anchorEl` (`triggerEl`), `floatingEl` (`dropdownEl`), `open` (`isVisible`), and calls `useFloatingNode({ anchorEl: triggerEl, floatingEl: dropdownEl, open: isVisible, parent: "auto", provide: true })`.
    - `parent: "auto"` + `provide: true` automatically links nested `<Menu>` submenus into a `FloatingNode` tree!
  - **`MenuTrigger.vue`:**
    - Binds DOM ref via `Primitive` `elementRef` to `node.refs.anchorEl`.
    - Attaches `useClick(node)` (for click triggers) or `useHover(node, { safePolygon: true })` (for hover triggers / submenus!).
  - **`MenuDropdown.vue`:**
    - Positioning: `usePosition(node, { placement: () => props.placement, middlewares: { offset: 4, flip: true, shift: { padding: 8 }, ...(props.autoMinWidth ? ... : {}) } })`.
    - Dismissal: `useOutsideClick(node)` + `useEscapeKey(node)` (automatically unwinds leaf submenu first without closing parent accidentally, or closes entire tree on outside click via `node.contains()`).
    - ARIA: `useRole(node, { role: "menu", listRef: itemElements })`.
    - Navigation: `useRovingFocus(node, { elementsList: itemElements, orientation: () => props.orientation, loop: true, focusOnHover: true, openOnArrowKeyDown: true, onEnter, onExit })` + `useTypeahead(node, { target: rovingFocus, items: itemLabels })`.
  - **`MenuDropdownItem.vue`:**
    - Registers item DOM element + label with `useCollection` (`@/composables/use-collection`) and uses `rovingFocus.getTabindex(index)` + `role` (`menuitem` / `menuitemradio` / `menuitemcheckbox`).
- **Tests (`packages/core/src/components/menu/__tests__/Menu.browser.test.ts`):**
  - [ ] Opens via click and `ArrowDown`/`ArrowUp` on trigger; focuses first/last item.
  - [ ] `ArrowDown`/`ArrowUp`/`Home`/`End` roving focus wraps and skips disabled items.
  - [ ] Hovering an item moves roving focus (`focusOnHover`).
  - [ ] Typeahead jumps to matching menu item.
  - [ ] Nested submenu: opens on `ArrowRight` (or hover with safe-polygon), `Escape` closes only submenu first, `ArrowLeft` exits submenu back to parent trigger, clicking outside closes the entire menu tree.
  - [ ] `MenuGroup` radio & checkbox selection states (`aria-checked`, `menuitemradio`, `menuitemcheckbox`).
- **Export:** Re-export `Menu*` from `packages/core/src/components/index.ts`.

**Exit Gate:** `vp check` + `vp test` pass; stale `menu/context.ts` removed if superseded.

---

### Phase 5: Wave 4 — `Combobox` & `Autocomplete` (Virtual Focus Input Widgets)

**Goal:** Fix `Combobox`'s broken `v-float` integration and align/migrate `Autocomplete`.

#### 5A. `Combobox`
- **Files:** `packages/core/src/components/combobox/Combobox.vue`, `ComboboxDropdown.vue`, `ComboboxInput.vue`, `ComboboxListbox.vue`, `ComboboxListItem.vue`, `index.ts`
- **Migration Mapping:**
  - **`Combobox.vue`:**
    - Replace broken `useFloating` / `FloatingContext` / `setFloatingOptions` pattern with `useFloatingNode({ anchorEl: triggerEl, floatingEl: dropdownEl, open: isVisible })`.
    - Expose `floatingNode` (and reactive position config or let `ComboboxDropdown` call `usePosition(node, ...)` directly—calling `usePosition` in `ComboboxDropdown` eliminates the awkward `setFloatingOptions` indirection!).
  - **`ComboboxDropdown.vue`:**
    - Call `usePosition(node, { placement: () => props.placement, strategy: () => props.strategy, transform: () => props.transform, autoUpdate: () => props.autoUpdate, middlewares })`.
    - Use `v-float`'s `matchWidth` (when `props.matchTriggerWidth` is true) + `offset(props.offset)` + `flip()` + `shift()`.
    - Add `useOutsideClick(node)` and `useEscapeKey(node)`.
  - **`ComboboxInput.vue`:**
    - Replace broken `useClick(floating, { outsideClick: true, onOutsideClick })` with `useClick(node, { toggle: false, ignoreKeyboard: true })` (if clicking input should open) + `useOutsideClick(node)` in root/dropdown.
    - Replace manual `useKeyIntent` + `MutationObserver` highlight indexing + `scrollIntoView` with `useAriaActivedescendant(node, { targetEl: triggerEl, containerEl: listboxEl, elementsList: listItems, orientation, editable: true, openOnArrowKeyDown: true, onSelect })`.
    - Replace manual ARIA attributes with `useRole(node, ...)` (verifying `role="combobox"`, `aria-autocomplete="list"`, `aria-controls`, `aria-expanded`, `aria-activedescendant`).
- **Tests:** Port `Combobox.cy.tsx` → `packages/core/src/components/combobox/__tests__/Combobox.browser.test.ts` (Vitest Browser + Playwright).

#### 5B. `Autocomplete`
- **Files:** `packages/core/src/components/autocomplete/Autocomplete.vue`, `AutocompleteInput.vue`, `AutocompleteList.vue`, `AutocompleteListItem.vue`, `index.ts`
- **Migration Mapping:**
  - Per **ADR-5**, either:
    1. Rebuild `Autocomplete` internals on `useFloatingNode` + `usePosition` + `useOutsideClick` + `useEscapeKey` + `useAriaActivedescendant` + `useTypeahead` + `useRole`, **or**
    2. Implement `Autocomplete` as a filtered wrapper over `Combobox`.
- **Tests:** Port/update `Autocomplete.spec.ts` → `packages/core/src/components/autocomplete/__tests__/Autocomplete.browser.test.ts`.
- **Export:** Uncomment/export `Combobox*` and `Autocomplete*` in `packages/core/src/components/index.ts`.

**Exit Gate:** `vp check` + `vp test` pass for both `Combobox` and `Autocomplete`.

---

### Phase 6: Wave 5 — `Dialog` (Modal Layering & Focus Containment)

**Goal:** Unify modal Escape/stacking and focus trapping with `v-float` so opening a `Dropdown`/`Tooltip`/`Combobox` inside a `Dialog` (or nested `Dialog`s) coordinates cleanly.

- **Files:** `packages/core/src/components/dialog/Dialog.vue`, `Dialog.scss`, `index.ts`
- **Migration Mapping:**
  - Node: `useFloatingNode({ anchorEl: ref(null), floatingEl: dialogRef, open: isOpen, parent: "auto", provide: true })` *(verify `v-float` supports `anchorEl: ref(null)` cleanly when `usePosition` is not called, since `Dialog` is viewport-centered via CSS rather than anchored).*
  - Dismissal: `useEscapeKey(node, { onEscape: () => { emit("escape"); isOpen.value = false } })`
  - Focus Trap: `useFocusTrap(node, { modal: true, initialFocus: () => contentRef.value, returnFocus: true })` (replaces direct `focus-trap` instantiation).
  - ARIA: `useRole(node, { role: "dialog", modal: true, labelledBy: () => props["aria-labelledby"], describedBy: () => props["aria-describedby"], controls: false })`.
  - Scroll Lock: Retain `useBodyScrollbar()` (`@/composables/body-scrollbar.ts`) instead of `dialogStore.openDialogsCount` manual DOM manipulation.
- **Tests (`packages/core/src/components/dialog/__tests__/Dialog.browser.test.ts`):**
  - [ ] Traps focus inside dialog when open; restores focus to opener on close.
  - [ ] Locks body scroll when `preventScroll` is true; handles nested dialogs via `useBodyScrollbar`.
  - [ ] Pressing `Escape` inside an open `Dropdown`/`Combobox` inside a `Dialog` closes only the inner floating surface first, then the `Dialog` on a second `Escape`.
- **Export:** Re-export `Dialog` from `packages/core/src/components/index.ts`.

**Exit Gate:** `vp check` + `vp test` pass, including nested overlay + dialog Escape interaction tests.

---

### Phase 7: Decommissioning, Cleanup & Hardening (Strangler Completion)

**Goal:** Remove dead hand-rolled code, unused dependencies, and finalize public exports.

- [ ] **7.1 Audit & Delete Obsolete Composables** (after confirming zero imports across `packages/` and `apps/`):
  - `packages/core/src/composables/dismissible-layer.ts`
  - `packages/core/src/composables/dropdown.ts`
  - `packages/core/src/composables/list-highlight.ts`
  - `packages/core/src/composables/useTypeAhead.ts`
  - `packages/core/src/composables/collection.ts` (if `ChipGroup.vue` is updated to `use-collection.ts`)
  - `packages/core/src/composables/focus-trap.ts` (if superseded by `v-float` `useFocusTrap`)
  - Update `packages/core/src/composables/index.ts` and `packages/core/src/composables/__tests__/escape-key.test.ts`.
- [ ] **7.2 Dependency Audit (`packages/core/package.json`)**:
  - Check if `focus-trap` can be removed once `Dialog` uses `v-float`'s `useFocusTrap`.
  - Confirm zero references to `@floating-ui/vue` or `@floating-ui/dom` remain in `src/`.
- [ ] **7.3 Build & Bundle Verification**:
  - Run `vp check` (oxlint + oxfmt + vue-tsc across workspace).
  - Run `vp test` (both `unit` and `browser` Vitest projects).
  - Run `vp build` (verify `packages/core/dist/` outputs ESM + UMD + types cleanly).
  - Update `apps/playground` demos and smoke-test interactively with `vp dev`.

---

## 7. Risk Register & Mitigations

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| **`v-float@0.15.1` pre-1.0 API churn** (marked WIP in its README) | Medium | Medium | Pin version in `pnpm-workspace.yaml` catalog; keep component-facing APIs Vex-owned; isolate shared integration quirks in Phase 1 helpers. |
| **`Primitive` ref mismatch** (`ref` binds component instance `{ el }`, not `HTMLElement`) | High | High | Enforce `:element-ref` or `.el` unwrapping helper from Phase 1; verify with strict TypeScript (`vp check`). |
| **`Transition` / `Teleport` race with `usePosition`** | Medium | Medium | Test every component in real Chromium via Playwright (`*.browser.test.ts`), verifying coordinates on initial open and during resize/scroll. |
| **`useRole` attribute collisions** (e.g., `Tooltip` needs `aria-describedby`, not `aria-controls`) | Medium | Low | Inspect exact attributes rendered by `useRole` in browser tests; pass `controls: false` or `enabled` overrides where WAI-ARIA patterns differ. |
| **Virtual `aria-activedescendant` vs DOM focus conflicts** in `Combobox` | Medium | Medium | Use `v-float` `useAriaActivedescendant` with `editable: true` so DOM focus never leaves `<input>`, and verify `ArrowDown`/`Enter`/`Escape`/IME composition in Playwright. |

---

## 8. Definition of Done (Per Migration Wave)

Every wave is considered **Done** only when all six gates pass:

1. **Zero legacy floating imports** (`@floating-ui/*`, `useListHighlight`, `useDropdownAria`, `useLayer`, `useTypeAhead`) remain in the wave's components.
2. **Type-safe & formatted:** `vp check` exits `0` with zero warnings or errors.
3. **Browser-tested:** A dedicated `*.browser.test.ts` file passes in Playwright Chromium (`vp test`) covering positioning, collision flip, keyboard navigation, ARIA roles/attributes, focus management, and dismissal.
4. **Playground verified:** Interactive demo added/updated in `apps/playground` and tested via `vp dev`.
5. **Library build green:** `vp build` completes cleanly.
6. **Exported:** Component is exported in `packages/core/src/components/index.ts`.
