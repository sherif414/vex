import { describe, expect, it } from "vite-plus/test"
import { userEvent } from "vite-plus/test/browser"
import { render } from "vitest-browser-vue"
import { h } from "vue"

import {
  Accordion,
  AccordionContent,
  AccordionHeader,
  AccordionItem,
  AccordionTrigger,
} from "../index"

/* -------------------------------------------------------------------------- */
/*                                   Fixtures                                 */
/* -------------------------------------------------------------------------- */

type AccordionItemConfig = {
  value: string
  trigger: string
  content: string
  collapsible: boolean
  disabled: boolean
  initiallyExpanded: boolean
  alwaysExpanded: boolean
}

type AccordionProps = {
  multiple?: boolean
  as?: string
  modelValue?: string[]
}

const ITEM_DEFAULTS = {
  collapsible: true,
  disabled: false,
  initiallyExpanded: false,
  alwaysExpanded: false,
} satisfies Omit<AccordionItemConfig, "value" | "trigger" | "content">

/**
 * Builds `count` predictable items: `item1`/`Trigger 1`/`Content 1`, and so on. Customise
 * individual items by keying `overrides` with their 1-based position.
 */
function createItems(
  count: number,
  overrides: Partial<Record<number, Partial<AccordionItemConfig>>> = {},
): AccordionItemConfig[] {
  return Array.from({ length: count }, (_, index) => {
    const position = index + 1
    return {
      ...ITEM_DEFAULTS,
      value: `item${position}`,
      trigger: `Trigger ${position}`,
      content: `Content ${position}`,
      ...overrides[position],
    }
  })
}

function renderItem(item: AccordionItemConfig) {
  return h(
    AccordionItem,
    {
      value: item.value,
      collapsible: item.collapsible,
      disabled: item.disabled,
      initiallyExpanded: item.initiallyExpanded,
      alwaysExpanded: item.alwaysExpanded,
    },
    {
      default: ({ expanded }: { expanded: boolean }) => [
        h(AccordionHeader, null, () => h(AccordionTrigger, null, () => item.trigger)),
        h(
          AccordionContent,
          { style: { display: expanded ? undefined : "none" } },
          () => item.content,
        ),
      ],
    },
  )
}

function renderAccordion(
  props: AccordionProps = {},
  items: AccordionItemConfig[] = createItems(2),
) {
  return render(Accordion, {
    props,
    slots: {
      default: () => items.map(renderItem),
    },
  })
}

/* -------------------------------------------------------------------------- */
/*                             Locators & Assertions                          */
/* -------------------------------------------------------------------------- */

type AccordionScreen = Awaited<ReturnType<typeof renderAccordion>>

type AccordionItemHandle = {
  trigger: ReturnType<AccordionScreen["getByRole"]>
  content: ReturnType<AccordionScreen["getByText"]>
}

function getItems(screen: AccordionScreen, items: AccordionItemConfig[]): AccordionItemHandle[] {
  return items.map((item) => ({
    trigger: screen.getByRole("button", { name: item.trigger }),
    content: screen.getByText(item.content),
  }))
}

async function setupAccordion(
  props: AccordionProps = {},
  items: AccordionItemConfig[] = createItems(2),
) {
  const screen = await renderAccordion(props, items)

  return {
    screen,
    items: getItems(screen, items),
  }
}

async function expectExpanded(item: AccordionItemHandle) {
  await expect.element(item.trigger).toHaveAttribute("aria-expanded", "true")
  await expect.element(item.content).toBeVisible()
}

async function expectCollapsed(item: AccordionItemHandle) {
  await expect.element(item.trigger).toHaveAttribute("aria-expanded", "false")
  await expect.element(item.content).not.toBeVisible()
}

async function expectExpansion(items: AccordionItemHandle[], states: boolean[]) {
  for (const [index, item] of items.entries()) {
    if (states[index]) {
      await expectExpanded(item)
    } else {
      await expectCollapsed(item)
    }
  }
}

/* -------------------------------------------------------------------------- */
/*                                   Tests                                    */
/* -------------------------------------------------------------------------- */

describe("Accordion", () => {
  describe("initial state", () => {
    const cases: Array<{
      source: string
      props: AccordionProps
      items: AccordionItemConfig[]
      states: boolean[]
    }> = [
      {
        source: "the Accordion modelValue prop",
        props: { modelValue: ["item2"] },
        items: createItems(2),
        states: [false, true],
      },
      {
        source: "the AccordionItem initiallyExpanded prop",
        props: {},
        items: createItems(2, { 2: { initiallyExpanded: true } }),
        states: [false, true],
      },
      {
        source: "the AccordionItem alwaysExpanded prop",
        props: {},
        items: createItems(1, { 1: { alwaysExpanded: true } }),
        states: [true],
      },
      {
        source: "multiple modelValue entries",
        props: { multiple: true, modelValue: ["item1", "item3"] },
        items: createItems(3),
        states: [true, false, true],
      },
    ]

    it("collapses every item by default", async () => {
      const { items } = await setupAccordion()

      await expectExpansion(items, [false, false])
    })

    it.each(cases)("expands items configured by $source", async ({ props, items, states }) => {
      const { items: handles } = await setupAccordion(props, items)

      await expectExpansion(handles, states)
    })
  })

  describe("single expansion", () => {
    it("expands one item at a time", async () => {
      const { items } = await setupAccordion()
      const [first, second] = items

      await first.trigger.click()
      await expectExpansion([first, second], [true, false])

      await second.trigger.click()
      await expectExpansion([first, second], [false, true])
    })

    it("collapses an expanded item when its trigger is clicked again", async () => {
      const { items } = await setupAccordion({}, createItems(1))
      const [item] = items

      await item.trigger.click()
      await expectExpanded(item)

      await item.trigger.click()
      await expectCollapsed(item)
    })
  })

  describe("multiple expansion", () => {
    it("keeps previously expanded items open", async () => {
      const { items } = await setupAccordion({ multiple: true })
      const [first, second] = items

      await first.trigger.click()
      await expectExpansion([first, second], [true, false])

      await second.trigger.click()
      await expectExpansion([first, second], [true, true])
    })
  })

  describe("keyboard interaction", () => {
    it("moves focus with Tab and toggles with Space and Enter", async () => {
      const { items } = await setupAccordion()
      const [first, second] = items

      await userEvent.tab()
      await expect.element(first.trigger).toHaveFocus()

      await userEvent.keyboard(" ")
      await expectExpanded(first)

      await userEvent.tab()
      await expect.element(second.trigger).toHaveFocus()

      await userEvent.keyboard("{Enter}")
      await expectExpansion([first, second], [false, true])
    })

    it("keeps focus on the trigger after toggling", async () => {
      const { items } = await setupAccordion({}, createItems(1))
      const [item] = items

      item.trigger.element().focus()
      await expect.element(item.trigger).toHaveFocus()

      await userEvent.keyboard("{Enter}")
      await expect.element(item.trigger).toHaveFocus()
      await expectExpanded(item)

      await userEvent.keyboard("{Enter}")
      await expect.element(item.trigger).toHaveFocus()
      await expectCollapsed(item)
    })

    // AccordionTrigger does not yet wire up roving focus / arrow-key navigation.
    it.todo("moves focus with ArrowDown, ArrowUp, Home, and End")
  })

  describe("item options", () => {
    describe("collapsible", () => {
      it.each([
        { collapsible: true, outcome: "collapsed", expanded: false },
        { collapsible: false, outcome: "expanded", expanded: true },
      ])(
        "leaves the item $outcome after a second click when collapsible is $collapsible",
        async ({ collapsible, expanded }) => {
          const { items } = await setupAccordion({}, createItems(1, { 1: { collapsible } }))
          const [item] = items

          await expectCollapsed(item)

          await item.trigger.click()
          await expectExpanded(item)

          await item.trigger.click()
          await expectExpansion([item], [expanded])
        },
      )
    })

    describe("disabled", () => {
      it("does not expand", async () => {
        const { items } = await setupAccordion({}, createItems(1, { 1: { disabled: true } }))
        const [item] = items

        await expectCollapsed(item)
        await expect.element(item.trigger).toBeDisabled()

        // Force the click: a native disabled button otherwise never dispatches it.
        await item.trigger.click({ force: true })
        await expectCollapsed(item)
      })
    })

    describe("alwaysExpanded", () => {
      it("stays expanded when its trigger is clicked", async () => {
        const { items } = await setupAccordion(
          {},
          createItems(1, { 1: { alwaysExpanded: true, collapsible: true } }),
        )
        const [item] = items

        await expectExpanded(item)

        await item.trigger.click()
        await expectExpanded(item)
      })
    })
  })

  describe("accessibility", () => {
    it("links each trigger and content through ARIA attributes", async () => {
      const { items } = await setupAccordion({}, createItems(1))
      const [item] = items

      await expectCollapsed(item)
      await expect.element(item.content).toHaveAttribute("role", "region")

      const controlsId = item.trigger.element().getAttribute("aria-controls")
      expect(controlsId).toBeTruthy()
      await expect.element(item.content).toHaveAttribute("id", controlsId!)

      const triggerId = item.trigger.element().getAttribute("id")
      expect(triggerId).toBeTruthy()
      await expect.element(item.content).toHaveAttribute("aria-labelledby", triggerId!)
    })
  })
})
