<script setup lang="ts">
import { sizes, totalCounts, type Counts } from '#shared/tracking'
const counts = defineModel<Counts>({ required: true })
</script>
<template>
  <div class="smoke-fields">
    <label v-for="(size, i) in sizes" :key="size"
      >{{ size }}<input v-model.number="counts[i]" required type="number" min="0" step="1" max="999"
    /></label>
  </div>
  <small v-if="totalCounts(counts) > 999" role="alert">The combined count cannot exceed 999.</small>
  <small v-else
    >Unspecified includes older and imported counts. Move them to a size to include them in spending.</small
  >
</template>
<style scoped>
.smoke-fields {
  display: grid;
  grid-template-columns: 1fr 1fr 1.4fr;
  gap: 8px;
}
.smoke-fields label,
.smoke-fields input {
  min-width: 0;
  width: 100%;
}
</style>
