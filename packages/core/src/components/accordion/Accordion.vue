<script lang="ts">
import type { InjectionKey, Ref } from "vue"

import type { SelectionGroup } from "@/composables"
import { useContext } from "@/composables"
import type { Collection } from "@/composables/use-collection"

export interface AccordionItem {
  templateRef: Ref<HTMLElement | null>
  triggerID: string
  id: string
}

export interface AccordionContext {
  group: SelectionGroup<string>
  collection: Collection<AccordionItem>
}

export const ACCORDION_INJECTION_KEY = Symbol("accordion") as InjectionKey<AccordionContext>

export function useAccordionCtx(component: string): AccordionContext {
  return useContext(ACCORDION_INJECTION_KEY, "Accordion", component)
}

export interface AccordionProps {
  /**
   * Allow multiple items to be expanded.
   *
   * @default false
   */
  multiple?: boolean
  /**
   * The HTML element to render as.
   *
   * @default "div"
   */
  as?: string
}
</script>

<script setup lang="ts">
import { provide } from "vue"

import { Primitive } from "@/components"
import { useSelectionGroup } from "@/composables"
import { useCollection } from "@/composables/use-collection"

const props = withDefaults(defineProps<AccordionProps>(), {
  multiple: false,
  as: "div",
})

const collection = useCollection<AccordionItem>()

const modelValue = defineModel<string[]>({ default: () => [] })
const group = useSelectionGroup(modelValue, {
  multiselect: () => props.multiple,
})

provide(ACCORDION_INJECTION_KEY, { group, collection })
</script>

<template>
  <Primitive :as="props.as">
    <slot />
  </Primitive>
</template>
