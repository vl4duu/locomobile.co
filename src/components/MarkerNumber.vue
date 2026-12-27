<script setup>
import { computed } from 'vue'

// Digits drawn as marker strokes, to match the hand-drawn dollar sign.
// Each entry is [width, path], on a canvas 30 units tall.
const GLYPHS = {
  0: [18, 'M11 2 C4 2 1 11 3 19 C5 28 14 27 16 18 C18 9 15 1 9 3'],
  1: [13, 'M4 8 L10 2 M10 2 C9 10 10 18 9 27'],
  2: [19, 'M3 8 C4 0 17 1 15 9 C14 15 6 20 2 26 C7 23 12 27 18 24'],
  3: [18, 'M3 5 C8 0 17 2 14 8 C12 12 8 13 7 13 C14 12 19 17 15 23 C12 28 4 27 1 23'],
  4: [19, 'M10 2 C8 8 5 14 2 18 C8 17 13 18 18 17 M13 10 C12 16 13 22 12 28'],
  5: [18, 'M16 3 C12 2 8 3 5 3 C4 7 4 10 3 13 C9 9 17 12 16 18 C15 26 6 28 1 24'],
  6: [17, 'M13 2 C6 6 2 13 2 19 C2 28 14 28 15 20 C16 13 6 11 3 18'],
  7: [18, 'M1 4 C6 5 12 3 17 3 C12 10 9 18 7 27'],
  8: [18, 'M14 7 C13 0 3 1 4 8 C5 13 15 14 15 21 C15 28 2 28 3 21 C3 15 13 13 14 7'],
  9: [17, 'M15 8 C13 1 3 2 3 10 C4 17 14 14 15 6 C16 14 14 21 11 28'],
  '+': [13, 'M2 15 L12 13 M7 9 L8 20'],
}
const GAP = 1.5

const props = defineProps({ text: { type: String, required: true } })

const drawing = computed(() => {
  let x = 0
  const strokes = [...props.text].map((char) => {
    const [width, path] = GLYPHS[char]
    const stroke = { path, x }
    x += width + GAP
    return stroke
  })
  // Three characters are drawn slightly smaller, to stay clear of the screen edge.
  const scale = props.text.length > 2 ? 0.313 : 0.365
  return { strokes, width: x - GAP, scale }
})
</script>

<template>
  <svg
      :width="drawing.width * drawing.scale"
      :height="30 * drawing.scale"
      :viewBox="`0 0 ${drawing.width} 30`"
  >
    <path v-for="(s, i) in drawing.strokes" :key="i" :d="s.path" :transform="`translate(${s.x} 0)`"/>
  </svg>
</template>

<style scoped>
svg {
  display: block;
  overflow: visible;
  fill: none;
  stroke: #fff;
  stroke-width: 4.2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
