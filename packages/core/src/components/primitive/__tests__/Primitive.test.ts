import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import { type Component, createApp, defineComponent, nextTick, ref } from "vue"

import { Primitive } from "../index"

let cleanup: (() => void) | null = null

function mount(component: Component, props: Record<string, unknown> = {}) {
  const container = document.createElement("div")
  document.body.appendChild(container)
  const app = createApp(component, props)
  const instance = app.mount(container)

  cleanup = () => {
    app.unmount()
    container.remove()
  }

  return { container, instance }
}

afterEach(() => {
  cleanup?.()
  cleanup = null
})

describe("Primitive", () => {
  it("renders as a div by default", () => {
    const Host = defineComponent({
      components: { Primitive },
      template: `<Primitive>Default div</Primitive>`,
    })

    const { container } = mount(Host)
    const el = container.firstElementChild!
    expect(el.tagName).toBe("DIV")
    expect(el.textContent).toBe("Default div")
  })

  it("renders as the specified HTML element", () => {
    const Host = defineComponent({
      components: { Primitive },
      template: `<Primitive as="button">Click me</Primitive>`,
    })

    const { container } = mount(Host)
    const el = container.firstElementChild!
    expect(el.tagName).toBe("BUTTON")
    expect(el.textContent).toBe("Click me")
  })

  it("renders void HTML elements without errors", () => {
    const Host = defineComponent({
      components: { Primitive },
      template: `<Primitive as="input" type="text" placeholder="Enter name" />`,
    })

    const { container } = mount(Host)
    const el = container.firstElementChild as HTMLInputElement
    expect(el.tagName).toBe("INPUT")
    expect(el.type).toBe("text")
    expect(el.placeholder).toBe("Enter name")
  })

  it("renders as a custom Vue component when passed to :as", () => {
    const CustomButton = defineComponent({
      props: { label: String },
      template: `<button class="custom-btn">{{ label }}<slot /></button>`,
    })

    const Host = defineComponent({
      components: { Primitive },
      setup() {
        return { CustomButton }
      },
      template: `<Primitive :as="CustomButton" label="Prefix: ">Save</Primitive>`,
    })

    const { container } = mount(Host)
    const btn = container.firstElementChild!
    expect(btn.tagName).toBe("BUTTON")
    expect(btn.classList.contains("custom-btn")).toBe(true)
    expect(btn.textContent).toBe("Prefix: Save")
  })

  it("forwards attributes, classes, styles, and event listeners", () => {
    const onClick = vi.fn()

    const Host = defineComponent({
      components: { Primitive },
      setup() {
        return { onClick }
      },
      template: `
        <Primitive
          as="button"
          aria-label="Test Button"
          data-testid="prim-btn"
          class="btn-primary"
          style="color: red"
          @click="onClick"
        >
          Click
        </Primitive>
      `,
    })

    const { container } = mount(Host)
    const btn = container.firstElementChild as HTMLButtonElement
    expect(btn.getAttribute("aria-label")).toBe("Test Button")
    expect(btn.getAttribute("data-testid")).toBe("prim-btn")
    expect(btn.classList.contains("btn-primary")).toBe(true)
    expect(btn.style.color).toBe("red")

    btn.click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  describe("asChild mode", () => {
    it("renders no wrapper element and exposes props and elementRef on the default slot", () => {
      const onClick = vi.fn()
      const capturedRef = ref<Element | null>(null)

      const Host = defineComponent({
        components: { Primitive },
        setup() {
          return { onClick, capturedRef }
        },
        template: `
          <Primitive
            as-child
            :element-ref="(el) => (capturedRef = el)"
            aria-label="Delegated"
            class="delegated-class"
            @click="onClick"
            v-slot="{ props, elementRef }"
          >
            <button v-bind="props" :ref="elementRef">Delegated Button</button>
          </Primitive>
        `,
      })

      const { container } = mount(Host)
      const btn = container.firstElementChild as HTMLButtonElement
      expect(btn.tagName).toBe("BUTTON")
      expect(btn.getAttribute("aria-label")).toBe("Delegated")
      expect(btn.classList.contains("delegated-class")).toBe(true)
      expect(capturedRef.value).toBe(btn)

      btn.click()
      expect(onClick).toHaveBeenCalledTimes(1)
    })

    it("treats as='template' as an alias for asChild without rendering an inert <template> tag", () => {
      const Host = defineComponent({
        components: { Primitive },
        template: `
          <Primitive as="template" data-role="item" v-slot="{ props }">
            <span v-bind="props">Template alias</span>
          </Primitive>
        `,
      })

      const { container } = mount(Host)
      expect(container.querySelector("template")).toBeNull()
      const span = container.firstElementChild!
      expect(span.tagName).toBe("SPAN")
      expect(span.getAttribute("data-role")).toBe("item")
      expect(span.textContent).toBe("Template alias")
    })

    it("handles plain text in slot without throwing", () => {
      const Host = defineComponent({
        components: { Primitive },
        template: `<Primitive as-child>Plain text content</Primitive>`,
      })

      const { container } = mount(Host)
      expect(container.textContent).toBe("Plain text content")
    })

    it("handles v-for and multiple root elements in slot without throwing", async () => {
      const items = ref(["One", "Two", "Three"])

      const Host = defineComponent({
        components: { Primitive },
        setup() {
          return { items }
        },
        template: `
          <ul>
            <Primitive as-child data-item="true" v-slot="{ props }">
              <li v-for="item in items" :key="item" v-bind="props">{{ item }}</li>
            </Primitive>
          </ul>
        `,
      })

      const { container } = mount(Host)
      const lis = container.querySelectorAll("li")
      expect(lis).toHaveLength(3)
      expect(lis[0].getAttribute("data-item")).toBe("true")
      expect(lis[2].textContent).toBe("Three")

      items.value.push("Four")
      await nextTick()
      expect(container.querySelectorAll("li")).toHaveLength(4)
    })

    it("handles empty or conditional (v-if='false') slot cleanly", () => {
      const Host = defineComponent({
        components: { Primitive },
        template: `
          <Primitive as-child>
            <span v-if="false">Hidden</span>
          </Primitive>
        `,
      })

      const { container } = mount(Host)
      expect(container.innerHTML).toBe("")
    })

    it("works with custom components inside the asChild slot", () => {
      const CustomLink = defineComponent({
        props: { href: String },
        template: `<a :href="href"><slot /></a>`,
      })

      const Host = defineComponent({
        components: { Primitive, CustomLink },
        template: `
          <Primitive as-child class="nav-link" v-slot="{ props, elementRef }">
            <CustomLink v-bind="props" :ref="elementRef" href="/home">Home</CustomLink>
          </Primitive>
        `,
      })

      const { container } = mount(Host)
      const link = container.firstElementChild as HTMLAnchorElement
      expect(link.tagName).toBe("A")
      expect(link.getAttribute("href")).toBe("/home")
      expect(link.classList.contains("nav-link")).toBe(true)
    })
  })

  it("supports function elementRef and exposes el", () => {
    const fnRef = vi.fn()
    const primRef = ref<{ el: Element | null } | null>(null)

    const Host = defineComponent({
      components: { Primitive },
      setup() {
        return { fnRef, primRef }
      },
      template: `
        <Primitive ref="primRef" as="section" :element-ref="fnRef">
          Section content
        </Primitive>
      `,
    })

    const { container } = mount(Host)
    const section = container.firstElementChild!
    expect(fnRef).toHaveBeenCalledWith(section, {})
    expect(primRef.value?.el).toBe(section)
  })
})
