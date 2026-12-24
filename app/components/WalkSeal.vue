<template>
  <svg class="mi-seal" viewBox="0 0 64 64" fill="none" stroke="currentColor" aria-hidden="true">
    <ellipse
      v-for="i in 24"
      :key="i"
      cx="32"
      cy="32"
      rx="12.5"
      ry="30"
      stroke-width=".65"
      :transform="'rotate(' + i * 7.5 + ' 32 32)'"
    />
    <path d="M24 37 29 27h3l-5 10zm5 0 5-10h3l-5 10zm5 0 5-10h3l-5 10z" fill="currentColor" stroke="none" />
  </svg>
</template>
