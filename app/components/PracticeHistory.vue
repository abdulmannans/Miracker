<script setup lang="ts">
import { type Recorder } from '#shared/daily'
import { validDay, type Account } from '#shared/health'
const props = defineProps<{ user: Account; day: string; record: Recorder; pending: boolean; error: string }>()
const selected = ref(props.day)
</script>
<template>
  <section class="report">
    <div class="mi-line">
      <h2>Practice history</h2>
      <input type="date" aria-label="Practice date" v-model="selected" :max="day" />
    </div>
    <FaithPanel
      v-if="validDay(selected) && selected <= day"
      :key="selected"
      :user="user"
      :day="selected"
      :record="record"
      :pending="pending"
      :error="error"
    />
    <p v-else class="mi-note">Choose a day up to today.</p>
  </section>
</template>
