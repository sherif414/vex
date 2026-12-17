# Vex UI → VFloat: Actionable Task Breakdown & Verification Runbook

> **Companion to:** [vfloat-migration-plan.md](./vfloat-migration-plan.md)  
> **Rule:** Every task is executed as a small, verifiable PR/commit. Never mark a task complete until its **Verification Process** passes all checks.

---

## 1. Standard Verification Playbook

Run these standard checks from the workspace root (`c:\projects\vex`) as specified in each task's verification process:

| Gate | Command | What It Verifies |
| --- | --- | --- |
| **Static Gate** | `vp check` | `oxfmt` formatting, `oxlint` lint rules (type-aware), and `vue-tsc` strict TypeScript (`verbatimModuleSyntax`, `exactOptionalPropertyTypes`) across all workspace packages |
| **Unit Gate** | `vp test --project unit` | Fast `happy-dom` unit tests matching `src/**/*.unit.{test,spec}.{js,ts,jsx,tsx}` |
| **Browser Gate** | `vp test --project browser` | Real Chromium Playwright tests (`vitest-browser-vue`) matching `src/**/*.browser.{test,spec}.{js,ts,jsx,tsx}` |
| **Targeted Browser Test** | `vp test --project browser <path>` | Fast feedback loop on a single component test file during development |
| **Build Gate** | `vp build` | Library bundle (`dist/index.js`, `dist/index.umd.cjs`) and type output |
| **Interactive Gate** | `vp dev` | Live playground verification in `apps/playground` (visual alignment, transitions, scroll/resize behavior) |

---

## 2. Master Task Tracker

| ID | Phase / Wave | Task | Depends On | Status |
| --- | --- | --- | --- | --- |
| `T0.1` | Phase 0 | Audit & clean up broken test files / naming conventions | — | `[ ]` |
| `T0.2` | Phase 0 | Sign off ADRs 1–5 in `vfloat-migration-plan.md` | — | `[ ]` |
| `T0.3` | Phase 0 | Establish clean baseline run (`vp check`, `vp test`, `vp build`) | `T0.1` | `[ ]` |
| `T1.1` | Phase 1 | Implement internal DOM element ref resolver for `Primitive` & slot triggers | `T0.2` | `[ ]` |
| `T1.2` | Phase 1 | Implement shared `v-float` middleware preset & disabled/open-state guard helper | `T0.2` | `[ ]` |
| `T1.3` | Phase 1 | Document & unit-test Phase 1 ACL helpers (`*.unit.test.ts`) | `T1.1`, `T1.2` | `[ ]` |
| `T2.1` | Wave 1 | Migrate `Tooltip.vue` internals to `v-float` | `T1.3` | `[ ]` |
| `T2.2` | Wave 1 | Write `Tooltip.browser.test.ts` & verify positioning, arrow, hover/focus, Escape, ARIA | `T2.1` | `[ ]` |
| `T2.3` | Wave 1 | Export `Tooltip` in `components/index.ts` & verify in playground | `T2.2` | `[ ]` |
| `T3.1` | Wave 2 | Migrate `Dropdown.vue` internals to `v-float` (`useClick`, `useHover`, `useOutsideClick`, `useEscapeKey`, `useRole`) | `T1.3` | `[ ]` |
| `T3.2` | Wave 2 | Write `Dropdown.browser.test.ts` & verify click/hover/keyboard/disabled/teleport | `T3.1` | `[ ]` |
| `T3.3` | Wave 2 | Retire & delete `components/floating/` (`Floating.vue`) & export `Dropdown` | `T3.2` | `[ ]` |
| `T4.1` | Wave 3 | Refactor `Menu.vue` & `MenuTrigger.vue` onto `useFloatingNode` (`parent: "auto"`, `provide: true`) | `T3.3` | `[ ]` |
| `T4.2` | Wave 3 | Refactor `MenuDropdown.vue`, `MenuDropdownItem.vue`, `MenuGroup.vue` (`usePosition`, `useRovingFocus`, `useTypeahead`, `useRole`, `useOutsideClick`, `useEscapeKey`) | `T4.1` | `[ ]` |
| `T4.3` | Wave 3 | Write `Menu.browser.test.ts` covering root menu, submenus, safe-polygon, typeahead, groups | `T4.2` | `[ ]` |
| `T4.4` | Wave 3 | Remove `menu/context.ts`, export `Menu*`, & verify in playground | `T4.3` | `[ ]` |
| `T5.1` | Wave 4 | Upgrade `Combobox.vue` & `ComboboxDropdown.vue` from legacy `v-float` API to `v-float@0.15.1` | `T1.3` | `[ ]` |
| `T5.2` | Wave 4 | Upgrade `ComboboxInput.vue`, `ComboboxListbox.vue`, `ComboboxListItem.vue` (`useAriaActivedescendant`, `useRole`) | `T5.1` | `[ ]` |
| `T5.3` | Wave 4 | Port `Combobox.cy.tsx` → `Combobox.browser.test.ts` & export `Combobox*` | `T5.2` | `[ ]` |
| `T5.4` | Wave 4 | Execute ADR-5 for `Autocomplete` (migrate to `v-float` or wrap `Combobox`) | `T5.3` | `[ ]` |
| `T5.5` | Wave 4 | Port `Autocomplete.spec.ts` → `Autocomplete.browser.test.ts` & export `Autocomplete*` | `T5.4` | `[ ]` |
| `T6.1` | Wave 5 | Migrate `Dialog.vue` focus trap & Escape stacking to `v-float` (`useFloatingNode`, `useFocusTrap`, `useEscapeKey`, `useRole`) + `useBodyScrollbar` | `T4.4`, `T5.3` | `[ ]` |
| `T6.2` | Wave 5 | Write `Dialog.browser.test.ts` (including nested `Dropdown`/`Combobox` inside `Dialog`) & export `Dialog` | `T6.1` | `[ ]` |
| `T7.1` | Phase 7 | Migrate `ChipGroup.vue` from legacy `collection.ts` to `use-collection.ts` | `T4.4` | `[ ]` |
| `T7.2` | Phase 7 | Delete obsolete composables & clean up `composables/index.ts` | `T6.2`, `T7.1` | `[ ]` |
| `T7.3` | Phase 7 | Audit `packages/core/package.json` dependencies & verify final `vp check`, `vp test`, `vp build` | `T7.2` | `[ ]` |

---

## 3. Detailed Tasks & Verification Procedures

### Phase 0: Baseline Audit, Toolchain Hygiene & Contracts

#### `T0.1` — Audit & clean up broken test files and test naming conventions
- **Scope:**
  - `packages/core/vite.config.ts` (unit project matches `*.unit.{test,spec}.*`; browser project matches `*.browser.{test,spec}.*`)
  - `packages/core/src/composables/__tests__/escape-key.test.ts` (currently imports removed `useEscapeKey` from `..`)
  - Legacy files: `Alert.cy.ts`, `Combobox.cy.tsx`, `Autocomplete.spec.ts`, `Checkbox.test.ts`, `composables/__tests__/*.test.ts`
- **Action:**
  1. Inventory which existing `*.test.ts` files are excluded by `vite.config.ts` (`unit` vs `browser` globs).
  2. Rename or mark legacy Cypress files (`Combobox.cy.tsx`, `Alert.cy.ts`) for porting so Vitest neither silently skips nor breaks on them.
  3. Quarantine or delete `composables/__tests__/escape-key.test.ts` (or replace it once `v-float` `useEscapeKey` tests cover it).
- **Verification Process:**
  1. Run `vp test` and confirm **zero** unexpected import errors in collected test files.
  2. Confirm `Accordion.browser.test.ts` executes and passes under the `browser` project.

#### `T0.2` — Sign off ADRs 1–5
- **Scope:** `docs/vfloat-migration-plan.md` Section 5
- **Action:** Confirm decisions on:
  - ADR-1: Retiring `components/floating/Floating.vue`.
  - ADR-2: Standardizing DOM ref extraction with `Primitive` (`:element-ref` / `asChild`).
  - ADR-3: Style binding mode (`applyStyles: false` + `:style="styles"` vs `applyStyles: true`).
  - ADR-4: Mount strategy (`v-if` vs `v-show` inside `<Teleport>` + `<Transition>`).
  - ADR-5: `Autocomplete` vs `Combobox` consolidation or parallel migration.
- **Verification Process:**
  1. Record the final choice for ADR-1 through ADR-5 in `docs/vfloat-migration-plan.md` so Waves 1–5 have zero ambiguity.

#### `T0.3` — Establish clean baseline
- **Scope:** Workspace root
- **Action:** Run full baseline checks before touching component code.
- **Verification Process:**
  1. `vp check` exits `0`.
  2. `vp test` passes all currently configured tests.
  3. `vp build` produces `packages/core/dist/` cleanly.

---

### Phase 1: Foundation & Anti-Corruption Layer (ACL)

#### `T1.1` — Implement internal DOM element ref resolver (`resolveElement` / `useElementRef`)
- **Depends on:** `T0.2`
- **Scope:** `packages/core/src/composables/` (e.g., internal `floating-helpers.ts` or `element-ref.ts`)
- **Action:**
  1. Implement a small helper that converts `Element | ComponentPublicInstance | null` (including `Primitive`'s exposed `{ el }` instance) into `HTMLElement | null` and assigns a `Ref<HTMLElement | null>`.
  2. Implement a single standard slot-trigger binding pattern (using `Primitive asChild` or `cloneVNode` validation) so `Tooltip` and `Dropdown` do not duplicate ref-injection boilerplate.
- **Verification Process:**
  1. **Static:** `vp check` passes with `strict: true` and `exactOptionalPropertyTypes: true`.
  2. **Unit (`*.unit.test.ts`):** Verify the resolver handles:
     - Native `HTMLElement`
     - Vue `ComponentPublicInstance` with `$el`
     - `Primitive` exposed `{ el: HTMLElement }`
     - `null` / `undefined` cleanup on unmount

#### `T1.2` — Implement shared `v-float` middleware preset & disabled/open-state guard helper
- **Depends on:** `T0.2`
- **Scope:** `packages/core/src/composables/floating-helpers.ts` (internal)
- **Action:**
  1. Create a typed helper building `UsePositionMiddlewaresOptions` from Vex component props (`offset`, `flip`, `shiftPadding`, `autoMinWidth` / `matchTriggerWidth`, `arrow`).
     - *Note:* Verify whether `autoMinWidth` requires `minWidth: ${rects.reference.width}px` via `size(...)` middleware vs `v-float`'s `matchWidth: true` (exact width). Keep `minWidth` behavior intact where existing props say `autoMinWidth`!
  2. Define the shared pattern for guarded open state (`disabled` / `readonly` forces `open` false and passes `enabled: () => !disabled && !readonly` to interaction composables).
- **Verification Process:**
  1. **Static:** `vp check` passes.
  2. **Unit (`*.unit.test.ts`):** Verify middleware builder outputs expected `offset`, `flip`, `shift`, `size`/`matchWidth`, and `arrow` options for each prop combination.

#### `T1.3` — Verify Phase 1 ACL coverage
- **Depends on:** `T1.1`, `T1.2`
- **Verification Process:**
  1. `vp test --project unit` passes all Phase 1 unit tests.
  2. `vp check` exits `0`.

---

### Phase 2 (Wave 1): `Tooltip`

#### `T2.1` — Migrate `Tooltip.vue` internals to `v-float`
- **Depends on:** `T1.3`
- **Scope:** `packages/core/src/components/tooltip/Tooltip.vue`, `Tooltip.scss`, `index.ts`
- **Action:**
  1. Remove `@floating-ui/vue` and missing `@/composables` (`useFloating`, `useArrow`, `arrowMiddleware`) imports.
  2. Wire `useFloatingNode({ anchorEl: TriggerEl, floatingEl: TooltipEl, arrowEl: ArrowEl, open: isTooltipVisible })`.
  3. Wire `usePosition(node, ...)` using Phase 1 middleware preset (`offset: 8`, `flip: true`, `shift: { padding: 8 }`, optional `autoMinWidth`).
  4. Wire `useArrow(node, { offset: "-4px" })` (disabled or skipped when `hideArrow` is true).
  5. Wire `useHover(node, { delay: () => ({ open: p.openDelay, close: 0 }) })`, `useFocus(node)`, and `useEscapeKey(node)`.
  6. Wire `useRole(node, { role: "tooltip", controls: false })` and ensure trigger receives `aria-describedby` pointing to `TooltipEl` ID.
  7. Keep `defineExpose({ open, close, [EXPOSED_EL]: TriggerEl })` intact.
- **Verification Process:**
  1. **Static:** `vp check` passes; grep `components/tooltip/` for `@floating-ui` returns 0 matches.

#### `T2.2` — Create & run `Tooltip.browser.test.ts`
- **Depends on:** `T2.1`
- **Scope:** `packages/core/src/components/tooltip/__tests__/Tooltip.browser.test.ts`
- **Verification Process (Automated Browser Assertions via `vitest-browser-vue`):**
  1. **Closed by default:** Tooltip content is hidden/unmounted initially.
  2. **Hover open/close + delay:** Hovering trigger opens tooltip after `openDelay`; unhovering closes it.
  3. **Focus open/close:** Tabbing onto trigger opens tooltip; blurring closes it.
  4. **Escape dismissal:** Pressing `Escape` closes an open tooltip.
  5. **Positioning & collision flip:** Trigger placed near viewport top with `placement="top"` flips tooltip below trigger (`getBoundingClientRect().top > triggerRect.bottom`).
  6. **Arrow rendering:** Arrow element is positioned when `hideArrow` is false and absent/hidden when `hideArrow` is true.
  7. **ARIA contract:** Tooltip has `role="tooltip"` and trigger has `aria-describedby="<tooltip-id>"`.
  8. Command: `vp test --project browser packages/core/src/components/tooltip/__tests__/Tooltip.browser.test.ts` passes 100%.

#### `T2.3` — Export `Tooltip` & verify in playground
- **Depends on:** `T2.2`
- **Scope:** `packages/core/src/components/index.ts`, `apps/playground`
- **Action:** Re-export `Tooltip` in `packages/core/src/components/index.ts`; add a demo route/section in `apps/playground`.
- **Verification Process:**
  1. `vp check` + `vp test` + `vp build` pass.
  2. Manual check via `vp dev`: hover, keyboard focus, arrow alignment, color/variant styles (`filled`/`light`), and viewport-edge flipping look crisp.

---

### Phase 3 (Wave 2): `Dropdown` & Retire `Floating.vue`

#### `T3.1` — Migrate `Dropdown.vue` internals to `v-float`
- **Depends on:** `T1.3`
- **Scope:** `packages/core/src/components/dropdown/Dropdown.vue`, `DropdownItem.vue`
- **Action:**
  1. Remove `@floating-ui/vue` and missing `@/composables` (`useFloating`, `useInjectRef`) imports; fix broken `useDelayedOpen` call.
  2. Wire `useFloatingNode({ anchorEl: TriggerEl, floatingEl: DropdownEl, open: isDropdownOpen })` (supporting both `#trigger` slot and external `props.triggerEl`).
  3. Wire `usePosition` with `placement`, `strategy`, `offset` (default `4`), and `autoMinWidth`.
  4. Wire `useClick(node, { enabled: () => p.triggerOn === "click" && !p.disabled })`.
  5. Wire `useHover(node, { enabled: () => p.triggerOn === "hover" && !p.disabled, delay: () => ({ open: p.openDelay, close: p.closeDelay }) })`.
  6. Wire `useOutsideClick(node, { enabled: () => p.triggerOn === "click" })` and `useEscapeKey(node, { onEscape })` (restoring focus to `TriggerEl` on Escape).
  7. Wire `useRole(node, { role: () => p.role, controls: true })` and preserve `ArrowDown`/`ArrowUp`/`Enter`/`Space` open triggers + `emit("open", e)`.
- **Verification Process:**
  1. **Static:** `vp check` passes; zero `@floating-ui` references in `components/dropdown/`.

#### `T3.2` — Create & run `Dropdown.browser.test.ts`
- **Depends on:** `T3.1`
- **Scope:** `packages/core/src/components/dropdown/__tests__/Dropdown.browser.test.ts`
- **Verification Process (Automated Browser Assertions):**
  1. **Click mode:** Clicking trigger opens dropdown; clicking outside closes it; clicking trigger again toggles or keeps expected state.
  2. **Hover mode:** Pointer enter opens after `openDelay`; moving pointer from trigger onto dropdown keeps it open; leaving closes after `closeDelay`.
  3. **Keyboard:** `ArrowDown`/`Enter`/`Space` on trigger opens dropdown and emits `open`; `Escape` closes dropdown and returns focus to trigger.
  4. **Disabled & external `triggerEl`:** `disabled: true` blocks pointer and keyboard opening; external `triggerEl` prop positions dropdown correctly.
  5. **Teleport & autoMinWidth:** `teleport: true` renders inside `document.body`; dropdown `width >= triggerWidth` when `autoMinWidth` is true.
  6. **ARIA contract:** Trigger has `aria-haspopup="menu"|"listbox"`, `aria-controls`, `aria-expanded`; panel has matching `id`, `role`, `aria-labelledby`.
  7. Command: `vp test --project browser packages/core/src/components/dropdown/__tests__/Dropdown.browser.test.ts` passes 100%.

#### `T3.3` — Retire `components/floating/` & export `Dropdown`
- **Depends on:** `T3.2`
- **Scope:** `packages/core/src/components/floating/`, `packages/core/src/components/index.ts`
- **Action:** Confirm zero imports of `floating/` anywhere in workspace, delete `packages/core/src/components/floating/`, and export `Dropdown`, `DropdownItem` from `packages/core/src/components/index.ts`.
- **Verification Process:**
  1. Search workspace for `Floating.vue` / `components/floating` → 0 hits.
  2. `vp check`, `vp test`, and `vp build` pass.
  3. Interactive check in `vp dev` playground.

---

### Phase 4 (Wave 3): `Menu` (Hierarchical Composite)

#### `T4.1` — Refactor `Menu.vue` & `MenuTrigger.vue` onto `useFloatingNode`
- **Depends on:** `T3.3`
- **Scope:** `packages/core/src/components/menu/Menu.vue`, `MenuTrigger.vue`
- **Action:**
  1. In `Menu.vue`, create `const node = useFloatingNode({ anchorEl: triggerEl, floatingEl: dropdownEl, open: isVisible, parent: "auto", provide: true })` so nested `<Menu>` instances automatically register in a parent-child tree.
  2. Provide the menu context (`node`, `triggerID`, `dropdownID`, `orientation`, `isSubmenu` derived from `Boolean(node.parent.value)`).
  3. In `MenuTrigger.vue`, bind `Primitive` `:element-ref` directly to `triggerEl` (fixing the component-instance ref bug), attach `useClick(node)` (for click mode) and `useHover(node, { safePolygon: true, enabled: () => interactionType === "hover" || isSubmenu })`.
- **Verification Process:**
  1. **Static:** `vp check` passes for `Menu.vue` and `MenuTrigger.vue`.

#### `T4.2` — Refactor `MenuDropdown.vue`, `MenuDropdownItem.vue`, & `MenuGroup.vue`
- **Depends on:** `T4.1`
- **Scope:** `packages/core/src/components/menu/MenuDropdown.vue`, `MenuDropdownItem.vue`, `MenuGroup.vue`
- **Action:**
  1. Switch item collection from removed `createCollection` to `@/composables/use-collection` (`useCollection`) tracking `{ el, label, disabled }`.
  2. In `MenuDropdown.vue`:
     - Bind `Primitive` `:element-ref` to `dropdownEl`.
     - Attach `usePosition(node, { placement: () => props.placement, middlewares: ... })`.
     - Attach `useOutsideClick(node)` and `useEscapeKey(node)` (node-tree aware).
     - Attach `useRole(node, { role: "menu", listRef: itemElements })`.
     - Attach `useRovingFocus(node, { elementsList: itemElements, orientation: () => props.orientation, loop: true, focusOnHover: true, openOnArrowKeyDown: true, onEnter, onExit, onSelect })`.
     - Attach `useTypeahead(node, { target: rovingFocus, items: itemLabels })`.
  3. In `MenuDropdownItem.vue`: bind `tabindex` via `rovingFocus.getTabindex(index)` (or `useRovingFocus` managed attributes), `role` (`menuitem` / `menuitemradio` / `menuitemcheckbox`), and close root/submenu cleanly on selection (unless grouped radio/checkbox stays open if desired).
- **Verification Process:**
  1. **Static:** `vp check` passes; zero `@floating-ui` or `useListHighlight` imports in `components/menu/`.

#### `T4.3` — Create & run `Menu.browser.test.ts`
- **Depends on:** `T4.2`
- **Scope:** `packages/core/src/components/menu/__tests__/Menu.browser.test.ts`
- **Verification Process (Automated Browser Assertions):**
  1. **Opening & initial focus:** Clicking trigger or pressing `ArrowDown`/`ArrowUp` opens menu and focuses first/last enabled item.
  2. **Roving focus & disabled skipping:** `ArrowDown`/`ArrowUp`/`Home`/`End` navigate items, wrap around, and skip `disabled` items.
  3. **Hover sync:** Moving pointer over an item moves active focus (`focusOnHover`).
  4. **Typeahead:** Typing `"c"` focuses the matching item starting with `"c"`.
  5. **Nested submenu tree:**
     - Opening submenu via `ArrowRight` (or hover) keeps parent menu open.
     - Pressing `ArrowLeft` closes only submenu and restores focus to submenu trigger.
     - Pressing `Escape` inside submenu closes **only** the submenu first (leaf-first unwinding); second `Escape` closes root menu.
     - Clicking outside both menus closes the entire tree.
  6. **Groups:** `MenuGroup` `type="radio"` and `type="checkbox"` update `aria-checked` and `v-model` accurately.
  7. Command: `vp test --project browser packages/core/src/components/menu/__tests__/Menu.browser.test.ts` passes 100%.

#### `T4.4` — Clean up `menu/context.ts`, export `Menu*`, & verify in playground
- **Depends on:** `T4.3`
- **Scope:** `packages/core/src/components/menu/context.ts`, `packages/core/src/components/index.ts`, `apps/playground`
- **Action:** Verify `menu/context.ts` is unused and delete it; export `Menu`, `MenuTrigger`, `MenuDropdown`, `MenuDropdownItem`, `MenuGroup` in `packages/core/src/components/index.ts`.
- **Verification Process:**
  1. `vp check`, `vp test`, and `vp build` pass.
  2. Manual check in `vp dev` playground (diagonal pointer travel across submenu safe-polygon, keyboard navigation, RTL direction if applicable).

---

### Phase 5 (Wave 4): `Combobox` & `Autocomplete`

#### `T5.1` — Upgrade `Combobox.vue` & `ComboboxDropdown.vue` to `v-float@0.15.1`
- **Depends on:** `T1.3`
- **Scope:** `packages/core/src/components/combobox/Combobox.vue`, `ComboboxDropdown.vue`
- **Action:**
  1. Remove non-existent `useFloating`, `FloatingContext`, `UseFloatingOptions`, and `setFloatingOptions` indirection from `Combobox.vue`.
  2. Create `const node = useFloatingNode({ anchorEl: triggerEl, floatingEl: dropdownEl, open: isVisible })` in `Combobox.vue` and provide `node` in `ComboboxContext`.
  3. Move `usePosition(node, ...)` directly into `ComboboxDropdown.vue` using props (`placement`, `strategy`, `transform`, `autoUpdate`, `offset`, `matchTriggerWidth`, `middlewares`), plus `useOutsideClick(node)` and `useEscapeKey(node)`.
  4. Bind `Primitive` `:element-ref` to `dropdownEl`.
- **Verification Process:**
  1. **Static:** `vp check` passes for `Combobox.vue` and `ComboboxDropdown.vue`.

#### `T5.2` — Upgrade `ComboboxInput.vue`, `ComboboxListbox.vue`, & `ComboboxListItem.vue`
- **Depends on:** `T5.1`
- **Scope:** `packages/core/src/components/combobox/ComboboxInput.vue`, `ComboboxListbox.vue`, `ComboboxListItem.vue`
- **Action:**
  1. Remove invalid `useClick(floating, { outsideClick: true, onOutsideClick })` and manual `useKeyIntent` / `scrollIntoView` wiring.
  2. Wire `useClick(node, { toggle: false, ignoreKeyboard: true, enabled: () => !disabled.value && !readonly.value })` on input if click-to-open is desired.
  3. Wire `useAriaActivedescendant(node, { targetEl: triggerEl, containerEl: listboxEl, elementsList: listItems, orientation, editable: true, openOnArrowKeyDown: true, scrollIntoView: true, onSelect })`.
  4. Keep physical DOM focus on `<input>` at all times (verify `preventPointerDown: true` on items so clicking options doesn't steal focus prematurely or cause blur-close races!).
  5. Sync `aria-expanded`, `aria-controls`, `aria-activedescendant`, and listbox ARIA cleanly (`useRole` or explicit bindings matching `Combobox.cy.tsx` contract).
- **Verification Process:**
  1. **Static:** `vp check` passes across all `combobox/*` files.

#### `T5.3` — Port `Combobox.cy.tsx` → `Combobox.browser.test.ts` & export `Combobox*`
- **Depends on:** `T5.2`
- **Scope:** `packages/core/src/components/combobox/__tests__/Combobox.browser.test.ts` (replace `Combobox.cy.tsx`), `packages/core/src/components/index.ts`
- **Verification Process (Automated Browser Assertions):**
  1. `role="combobox"` on input, `aria-expanded` toggles on open/close, `aria-activedescendant` updates without moving DOM focus away from `<input>`.
  2. Arrow keys (`ArrowDown`/`ArrowUp`/`Home`/`End`) navigate active option; `Enter` selects active option and closes single-select (stays open in `multiselect: true`).
  3. Clicking option selects it and updates `v-model` + input display value.
  4. `disabled: true` and `readonly: true` keep `aria-expanded="false"` on click/focus/keydown.
  5. `Escape` and outside click close the dropdown.
  6. Dropdown width matches trigger width when `matchTriggerWidth` is enabled.
  7. Command: `vp test --project browser packages/core/src/components/combobox/__tests__/Combobox.browser.test.ts` passes 100%; uncomment `Combobox*` exports in `components/index.ts`; `vp check` + `vp build` pass.

#### `T5.4` — Migrate or consolidate `Autocomplete` (per ADR-5)
- **Depends on:** `T5.3`
- **Scope:** `packages/core/src/components/autocomplete/*`
- **Action:**
  - If **separate component**: migrate `AutocompleteList.vue` & `AutocompleteInput.vue` to `useFloatingNode`, `usePosition`, `useOutsideClick`, `useEscapeKey`, `useAriaActivedescendant`, `useTypeahead`, and `useRole`; remove `@floating-ui/dom` and `useListHighlight`.
  - If **wrapper over `Combobox`**: refactor `Autocomplete*` to compose `Combobox*` primitives with built-in filtering.
- **Verification Process:**
  1. **Static:** `vp check` passes; zero `@floating-ui` or `useListHighlight` imports in `components/autocomplete/`.

#### `T5.5` — Port `Autocomplete.spec.ts` → `Autocomplete.browser.test.ts` & export `Autocomplete*`
- **Depends on:** `T5.4`
- **Scope:** `packages/core/src/components/autocomplete/__tests__/Autocomplete.browser.test.ts` (replace `Autocomplete.spec.ts`), `packages/core/src/components/index.ts`
- **Verification Process (Automated Browser Assertions):**
  1. Input has `role="combobox"`, `aria-autocomplete="list"`, `aria-required`, `aria-expanded`, `aria-controls`, `aria-activedescendant`.
  2. List has `role="listbox"`, `aria-multiselectable`, and positions relative to input.
  3. `ArrowDown`, `Home`, `End`, `PageUp`, `PageDown`, `Alt+ArrowDown`/`Alt+ArrowUp`, `Enter`, `Escape`, outside click, and type-ahead/filtering work in Chromium.
  4. Export `Autocomplete*` in `components/index.ts`; run `vp check`, `vp test`, `vp build`, and `vp dev` smoke test.

---

### Phase 6 (Wave 5): `Dialog` (Modal Layering & Focus Containment)

#### `T6.1` — Migrate `Dialog.vue` to `v-float` modal node & focus trap
- **Depends on:** `T4.4`, `T5.3`
- **Scope:** `packages/core/src/components/dialog/Dialog.vue`, `index.ts`
- **Action:**
  1. Replace manual `focus-trap` (`createFocusTrap`) and raw `keydown` `Escape` listener with:
     - `useFloatingNode({ anchorEl: ref(null), floatingEl: dialogRef, open: isOpen, parent: "auto", provide: true })`
     - `useFocusTrap(node, { modal: true, initialFocus: () => contentRef.value, returnFocus: true })`
     - `useEscapeKey(node, { onEscape: () => { emit("escape"); isOpen.value = false } })`
     - `useRole(node, { role: "dialog", modal: true, labelledBy: () => props["aria-labelledby"], describedBy: () => props["aria-describedby"], controls: false })`
  2. Replace `dialogStore.openDialogsCount` scroll-lock logic in `Dialog.vue` with `useBodyScrollbar()` (`@/composables/body-scrollbar.ts`) triggered by `isOpen` watcher (`if (props.preventScroll)`).
- **Verification Process:**
  1. **Static:** `vp check` passes; verify `Dialog.vue` no longer imports `focus-trap` directly.

#### `T6.2` — Create & run `Dialog.browser.test.ts` + export `Dialog`
- **Depends on:** `T6.1`
- **Scope:** `packages/core/src/components/dialog/__tests__/Dialog.browser.test.ts`, `packages/core/src/components/index.ts`
- **Verification Process (Automated Browser Assertions):**
  1. Opening dialog sets `role="dialog"`, `aria-modal="true"`, locks body scroll (`overflow: hidden`), emits `open`, and moves focus inside dialog.
  2. `Tab` / `Shift+Tab` cycles strictly within the dialog (`useFocusTrap`).
  3. Closing dialog restores body scroll and returns focus to the triggering element; emits `close`.
  4. **Composition / Layering check:** Open a `Dropdown` or `Combobox` *inside* an open `Dialog`:
     - Clicking inside the teleported dropdown does **not** close or fight the dialog focus trap.
     - First `Escape` closes only the inner `Dropdown`/`Combobox`; second `Escape` closes the `Dialog`.
  5. Export `Dialog` in `components/index.ts`; `vp check`, `vp test`, and `vp build` pass.

---

### Phase 7: Decommissioning, Cleanup & Hardening

#### `T7.1` — Align `ChipGroup.vue` collection usage
- **Depends on:** `T4.4`
- **Scope:** `packages/core/src/components/chip/ChipGroup.vue`
- **Action:** Migrate `ChipGroup.vue` from legacy `createCollection` (`composables/collection.ts`) to `useCollection` (`composables/use-collection.ts`) if still present, so only one collection pattern exists in the repo. (Note: `ChipGroup.vue` keeps non-floating `useRovingFocus` from `@/composables/roving-focus.ts`.)
- **Verification Process:**
  1. `vp check` passes; keyboard arrow navigation in `ChipGroup` works in `vp dev` or a browser test.

#### `T7.2` — Delete obsolete hand-rolled composables
- **Depends on:** `T6.2`, `T7.1`
- **Scope:** `packages/core/src/composables/`
- **Action:**
  1. Search the entire repo (`packages/` and `apps/`) to confirm zero remaining imports for each candidate:
     - `dismissible-layer.ts` (`useLayer`)
     - `dropdown.ts` (`useDropdownAria`)
     - `list-highlight.ts` (`useListHighlight`)
     - `useTypeAhead.ts` (`useTypeAhead`)
     - `collection.ts` (once `ChipGroup` no longer uses it)
     - `focus-trap.ts` (once `Dialog` uses `v-float`'s `useFocusTrap`)
  2. Delete confirmed unused files and remove their exports from `packages/core/src/composables/index.ts`.
  3. Remove stale `composables/__tests__/escape-key.test.ts` if not already removed in `T0.1`.
- **Verification Process:**
  1. Repo-wide symbol search for deleted composables returns 0 hits.
  2. `vp check` and `vp test` pass cleanly.

#### `T7.3` — Dependency audit & final release verification
- **Depends on:** `T7.2`
- **Scope:** `packages/core/package.json`, `pnpm-lock.yaml`, `packages/core/src/index.ts`
- **Action:**
  1. Confirm `focus-trap` can be removed from `packages/core/package.json` (run `vp install` outside sandbox if lockfile changes) if no code imports it.
  2. Confirm zero imports of `@floating-ui/vue` or `@floating-ui/dom` exist in `packages/core/src` or `apps/playground/src`.
  3. Verify `packages/core/src/components/index.ts` exports all migrated components cleanly.
- **Verification Process (Final Sign-Off):**
  1. `vp check` exits `0` with 0 errors and 0 warnings.
  2. `vp test` passes 100% of `unit` and `browser` test suites (0 skipped/todo regressions on migrated components).
  3. `vp build` builds `packages/core/dist/index.js`, `packages/core/dist/index.umd.cjs`, and `.d.ts` files without errors.
  4. `vp dev` smoke test in `apps/playground` passes interactive visual, keyboard, and screen-reader-attribute checks for `Tooltip`, `Dropdown`, `Menu`, `Combobox`, `Autocomplete`, and `Dialog`.
