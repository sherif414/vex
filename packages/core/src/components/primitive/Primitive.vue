<script setup lang="ts">
import type { Component, ComponentPublicInstance, VNodeRef } from "vue"
import { computed, ref, useAttrs } from "vue"

export interface PrimitiveProps {
  /**
   * HTML tag name or Vue component to render when `asChild` is false.
   */
  as?: string | Component
  /**
   * When true, renders nothing itself and delegates rendering to the default slot, exposing `props`
   * and `elementRef` as slot props.
   */
  asChild?: boolean
  /**
   * Optional ref callback or Ref forwarded to the underlying element or component.
   */
  elementRef?: VNodeRef
}

export interface PrimitiveSlotProps {
  /**
   * Fallthrough attributes and event listeners to bind via `v-bind="props"`.
   */
  props: Record<string, unknown>
  /**
   * Ref callback to bind via `:ref="elementRef"`.
   */
  elementRef: (el: Element | ComponentPublicInstance | null) => void
}

defineOptions({
  inheritAttrs: false,
})

const props = withDefaults(defineProps<PrimitiveProps>(), {
  as: "div",
  asChild: false,
})

defineSlots<{
  default(props: PrimitiveSlotProps): unknown
}>()

const attrs = useAttrs()
const internalRef = ref<Element | null>(null)
const isAsChild = computed(() => props.asChild || props.as === "template")

function setElementRef(el: Element | ComponentPublicInstance | null) {
  internalRef.value = el instanceof Element ? el : ((el?.$el as Element | null) ?? null)

  if (typeof props.elementRef === "function") {
    props.elementRef(el, {})
  } else if (
    props.elementRef &&
    typeof props.elementRef === "object" &&
    "value" in props.elementRef
  ) {
    props.elementRef.value = el
  }
}

defineExpose({
  el: internalRef,
})
</script>

<template>
  <slot v-if="isAsChild" :props="attrs" :element-ref="setElementRef" />

  <component :is="as" v-else :ref="setElementRef" v-bind="attrs">
    <slot :props="attrs" :element-ref="setElementRef" />
  </component>
</template>
