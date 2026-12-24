<script setup lang="ts">
import { niceDate, type Entry } from '#shared/health'
const props = defineProps<{ rows: Entry[] }>()
const trend = computed(() => {
  const points = props.rows
    .filter((r) => r.category !== 'preference')
    .slice(0, 12)
    .reverse()
  if (points.length < 2) return null
  const nums = points.map((r) => Number(r.value))
  const min = Math.min(...nums),
    max = Math.max(...nums)
  const end = points[points.length - 1]!,
    start = points[0]!
  const coords = nums.map((n, i) => ({
    x: 4 + (i * 292) / (nums.length - 1),
    y: max === min ? 32 : 57 - (50 * (n - min)) / (max - min),
  }))
  const change = Number((Number(end.value) - Number(start.value)).toFixed(3))
  const label = (day: string) => niceDate(day) + (day.length === 10 ? ' ' + day.slice(0, 4) : '')
  return {
    coords,
    line: coords.map((p) => p.x + ',' + p.y).join(' '),
    change: (change > 0 ? '+' : '') + change + ' ' + end.unit,
    start: label(start.date),
    end: label(end.date),
  }
})
</script>
<template>
  <div v-if="trend" class="history-strip">
    <div class="mi-line">
      <span>Last {{ trend.coords.length }} readings</span
      ><span class="mi-code">Change {{ trend.change }}</span>
    </div>
    <svg
      viewBox="0 0 300 64"
      width="100%"
      role="img"
      :aria-label="
        'Change from ' +
        trend.start +
        ' to ' +
        trend.end +
        ' is ' +
        trend.change +
        '. Points are spaced by reading.'
      "
    >
      <polyline
        :points="trend.line"
        stroke="currentColor"
        stroke-width="1.2"
        fill="none"
        stroke-linejoin="round"
      />
      <circle v-for="(p, i) in trend.coords" :key="i" :cx="p.x" :cy="p.y" r="2.6" fill="currentColor" />
    </svg>
    <div class="mi-line mi-tint">
      <small>{{ trend.start }}</small
      ><small>{{ trend.end }}</small>
    </div>
  </div>
</template>
