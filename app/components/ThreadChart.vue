<script setup lang="ts">
const props = defineProps<{ values: (number | null)[]; selected?: number; hero?: boolean }>()
const groups = computed(() => {
  const max = Math.max(25, ...props.values.map((v) => v ?? 0))
  return props.values.map((value, i) => {
    const height = ((value ?? 0) * 96) / max
    const n = props.hero ? Math.ceil(height / 3.3) : Math.max(3, Math.round(height / 5))
    const paths =
      height > 0
        ? Array.from({ length: 2 * n + 1 }, (_, k) => {
            const y = 100 + (height * (k - n)) / n
            return 'M0 100 C17 100 24 ' + y + ' 50 ' + y + ' S83 100 100 100'
          })
        : []
    const opacity = props.selected == null ? 1 : props.selected === i ? 1 : 0.32
    return { paths, opacity, value }
  })
})
</script>
<template>
  <svg viewBox="0 0 700 200" preserveAspectRatio="none" aria-hidden="true" stroke="currentColor" fill="none">
    <g
      v-for="(group, index) in groups"
      :key="index"
      :transform="'translate(' + index * 100 + ' 0)'"
      :opacity="group.opacity"
    >
      <path
        v-for="path in group.paths"
        :key="path"
        :d="path"
        :stroke-width="hero ? 0.72 : 0.85"
        vector-effect="non-scaling-stroke"
      />
      <path
        v-if="!group.paths.length"
        d="M3 100h94"
        :stroke-dasharray="group.value === null ? '2 4' : undefined"
        vector-effect="non-scaling-stroke"
        opacity=".6"
      />
    </g>
  </svg>
</template>
