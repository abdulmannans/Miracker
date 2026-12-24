<script setup lang="ts">
const tab = defineModel<string>()
const icons = {
  Today: 'M3 4h7v7H3zM14 4h7v7h-7zM3 15h7v6H3zM14 15h7v6h-7z',
  Health: 'M2 12h5l3-9 4 18 3-9h5',
  Progress: 'M4 20v-5m8 5V9m8 11V3',
  FAQ: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M9 9a3 3 0 1 1 4 3l-1 1v1m0 3v.1',
}
</script>
<template>
  <nav class="mi-nav" aria-label="Main">
    <button
      v-for="(path, name) in icons"
      :key="name"
      :aria-current="tab === name ? 'page' : undefined"
      @click="tab = name"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.7"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path :d="path" /></svg
      >{{ name }}
    </button>
  </nav>
</template>
