<script setup lang="ts">
// A continuous family of curves echoes the threads in the weekly walk chart.
// Cubic segments keep each strand smooth at any display size.
function strand(index: number) {
  const t = index / 63
  const angle = (t - 0.5) * 0.98
  const point = (u: number) => {
    const a = u * Math.PI * 2
    const x = 218 * Math.cos(a) + 29 * Math.cos(3 * a + t * 2.4)
    const y = (113 + 23 * Math.sin(t * Math.PI)) * Math.sin(a) + 63 * Math.sin(2 * a - 1.25 + t * 2.1)
    const r = angle - 0.43
    return [300 + x * Math.cos(r) - y * Math.sin(r), 235 + x * Math.sin(r) + y * Math.cos(r)] as const
  }
  const fmt = (p: readonly number[]) => p.map((v) => v.toFixed(1)).join(' ')
  const n = 16
  const handle = (i: number, sign: number) => {
    const p = point(i / n),
      before = point((i - 1) / n),
      after = point((i + 1) / n)
    return fmt([p[0] + (sign * (after[0] - before[0])) / 6, p[1] + (sign * (after[1] - before[1])) / 6])
  }
  let path = 'M' + fmt(point(0))
  for (let i = 0; i < n; i++)
    path += 'C' + handle(i, 1) + ' ' + handle(i + 1, -1) + ' ' + fmt(point((i + 1) / n))
  return path + 'Z'
}
const paths = Array.from({ length: 64 }, (_, i) => strand(i))
</script>
<template>
  <svg class="motion-loop" aria-hidden="true" viewBox="0 0 600 480" fill="none" stroke="currentColor">
    <path
      v-for="(d, i) in paths"
      :key="i"
      :d="d"
      :stroke-opacity="0.5 + 0.47 * Math.sin((Math.PI * i) / 63)"
      stroke-width=".94"
    />
  </svg>
</template>
