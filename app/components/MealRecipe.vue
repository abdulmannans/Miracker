<script setup lang="ts">
import type { Recorder } from '#shared/daily'
import type { Account } from '#shared/health'
import { optionsFor } from '#shared/recipes'
const props = defineProps<{
  user: Account
  meal: string
  day: string
  record: Recorder
  pending: boolean
  error: string
}>()
const emit = defineEmits<{ edit: [] }>()
const choices = computed(() => optionsFor(props.user, props.day, props.meal))
const open = ref(false),
  index = ref(0)
const recipe = computed(() => choices.value[index.value])
async function save() {
  if (recipe.value && (await props.record(props.meal, recipe.value.id))) {
    index.value = 0
    open.value = false
  }
}
function viewRecipe() {
  index.value = 0
  open.value = true
}
</script>
<template>
  <button
    class="meal-button"
    :aria-label="meal + ' recipe · ' + (choices[0]?.name ?? 'No matches')"
    @click="viewRecipe"
  >
    <span>{{ choices[0]?.name ?? 'No matches' }}</span> ↗
  </button>
  <SheetDialog v-if="open" :title="meal" :busy="pending" @close="open = false">
    <article v-if="recipe" class="recipe">
      <span class="mi-uppercase">{{ recipe.cuisine }} · {{ recipe.minutes }} min · Serves 1</span>
      <h3>{{ recipe.name }}</h3>
      <ul>
        <li v-for="ingredient in recipe.ingredients" :key="ingredient">{{ ingredient }}</li>
      </ul>
      <ol>
        <li v-for="step in recipe.steps" :key="step">{{ step }}</li>
      </ol>
      <p v-if="user.profile?.prefs?.halal">Use halal-certified ingredients and verify prepared foods.</p>
      <p>
        Check every label and cross-contact risk. Times assume the listed cooked ingredients are ready.
        <a
          class="link"
          target="_blank"
          rel="noreferrer"
          href="https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures"
          >Food safety ↗</a
        >
      </p>
      <div v-if="error" role="alert">{{ error }}</div>
      <div class="actions">
        <button
          v-if="choices.length > 1"
          class="outline"
          :disabled="pending"
          @click="index = (index + 1) % choices.length"
        >
          Swap · {{ index + 1 }}/{{ choices.length }}
        </button>
        <button v-if="index" class="mi-cta" :disabled="pending" @click="save">Choose this meal</button>
        <button v-else class="mi-cta" @click="open = false">Keep meal</button>
      </div>
    </article>
    <p v-else>
      No recipe in this collection matches all your preferences. Your exclusions are still in effect.
    </p>
    <button class="link setup-link" @click="emit('edit')">Meal preferences →</button>
  </SheetDialog>
</template>
