<script setup lang="ts">
import { diets, cuisines, allergens, week, adultBMI, latest, type Preferences } from '#shared/preferences'
import { eligible } from '#shared/recipes'
import { mealNames } from '#shared/daily'
import type { Entry } from '#shared/health'
const p = defineModel<Preferences>({ required: true })
const props = defineProps<{
  entries: Entry[]
  tracks: string[]
  measurements: { height: string; weight: string }
  section: string
}>()
const matches = computed(() =>
  mealNames.filter((m) => props.tracks.includes(m)).map((m) => ({ meal: m, n: eligible(p.value, m).length })),
)
const imported = computed(() => {
  const preferred = latest(props.entries, 'diet')?.value.toLowerCase().trim()
  const diet = diets.find((d) => d.toLowerCase() === preferred)
  const date = latest(props.entries, 'cuisine')?.date
  const selected = cuisines.filter((c) =>
    props.entries.some(
      (e) => e.metric === 'cuisine' && e.date === date && e.value.toLowerCase() === c.toLowerCase(),
    ),
  )
  return { diet, selected }
})
function useSaved() {
  if (imported.value.diet) p.value.diet = imported.value.diet
  if (imported.value.selected.length) p.value.cuisines = imported.value.selected
}
const height = computed(() => latest(props.entries, 'height'))
const weight = computed(() => latest(props.entries, 'weight'))
const bmi = computed(() =>
  adultBMI(
    Number(props.measurements.height || height.value?.value),
    Number(props.measurements.weight || weight.value?.value),
  ),
)
</script>
<template>
  <div class="extras">
    <details :open="section === 'food'">
      <summary>Meals &amp; allergies</summary>
      <div class="stack">
        <label class="choice"
          ><input v-model="p.meals" type="checkbox" />Suggest recipes for my scheduled meals</label
        >
        <small
          >Choose Breakfast, Lunch or Dinner in the checklist above. Vegetarian recipes exclude eggs.
          Non-vegetarian includes plant-based meals.</small
        >
        <button type="button" class="link" v-if="imported.diet || imported.selected.length" @click="useSaved">
          Use saved preferences · {{ [imported.diet, ...imported.selected].filter(Boolean).join(', ') }}
        </button>
        <label
          >Diet<select v-model="p.diet">
            <option v-for="d in diets" :key="d">{{ d }}</option>
          </select></label
        >
        <label class="choice"><input v-model="p.halal" type="checkbox" />Require halal ingredients</label>
        <fieldset>
          <legend>Cuisines · leave blank for all</legend>
          <div class="options">
            <label v-for="c in cuisines" :key="c"
              ><input v-model="p.cuisines" type="checkbox" :value="c" />{{ c }}</label
            >
          </div>
        </fieldset>
        <fieldset>
          <legend>Exclude allergens</legend>
          <div class="options">
            <label v-for="a in allergens" :key="a"
              ><input v-model="p.allergies" type="checkbox" :value="a" />{{ a }}</label
            >
          </div>
        </fieldset>
        <label
          >Other ingredients to avoid<input
            v-model.trim="p.avoid"
            placeholder="Separate keywords with commas"
            maxlength="200"
        /></label>
        <div v-if="p.meals" class="meal-summary" role="status">
          <b>Matching recipes</b>
          <div v-for="item in matches" :key="item.meal" class="mi-line">
            <span>{{ item.meal }}</span
            ><span class="mi-code">{{ item.n || 'No matches' }}</span>
          </div>
          <small v-if="!matches.length">Select at least one meal in your checklist.</small>
          <small v-else-if="matches.some((m) => !m.n)"
            >Empty slots stay empty. Consider more cuisines or plan that meal yourself.</small
          >
        </div>
        <small
          >Keyword matching is literal. Swap and suggestion filters use the same exclusions. Always check
          labels, certification and cross-contact before preparing food.</small
        >
      </div>
    </details>
    <details :open="section === 'faith'">
      <summary>Optional practices · Namaz, zikr &amp; fasting</summary>
      <div class="stack">
        <small
          >Only enabled tools appear on Today. Logs are saved to your account, with no GPS or automatic timing
          judgments.</small
        >
        <label class="choice"><input v-model="p.prayers" type="checkbox" />Namaz · five daily prayers</label>
        <label class="choice"><input v-model="p.zikr" type="checkbox" />Zikr counter</label>
        <label class="choice"><input v-model="p.fasting" type="checkbox" />Fast tracker</label>
        <template v-if="p.fasting">
          <fieldset>
            <legend>Planned fasting days</legend>
            <div class="walk-days">
              <label v-for="d in week" :key="d"
                ><input type="checkbox" v-model="p.fastDays" class="sr-only" :value="d" />{{ d }}</label
              >
            </div>
          </fieldset>
          <label class="choice"
            ><input v-model="p.whiteDays" type="checkbox" />13th, 14th and 15th of the Hijri month</label
          >
          <label
            >Local calendar adjustment<select v-model.number="p.hijriOffset">
              <option v-for="n in [-2, -1, 0, 1, 2]" :key="n" :value="n">
                {{ n === 0 ? 'Umm al-Qura calendar' : (n > 0 ? '+' : '') + n + ' day(s)' }}
              </option>
            </select></label
          >
        </template>
      </div>
    </details>
    <details :open="section === 'body'">
      <summary>Body measurements &amp; BMI</summary>
      <div class="stack">
        <label class="choice"
          ><input v-model="p.bmi" type="checkbox" />I’m 20 or older and want to see my BMI</label
        >
        <template v-if="p.bmi">
          <small
            >Optional readings are saved to Health for today. Leave a field blank to use your latest saved
            value.</small
          >
          <div class="pair">
            <label
              >Height (cm)<input
                v-model="measurements.height"
                type="text"
                inputmode="decimal"
                :placeholder="height?.value || 'Centimetres'"
            /></label>
            <label
              >Weight (kg)<input
                v-model="measurements.weight"
                type="text"
                inputmode="decimal"
                :placeholder="weight?.value || 'Kilograms'"
            /></label>
          </div>
          <div v-if="bmi" class="feedback" aria-live="polite">
            BMI {{ bmi.value }} · {{ bmi.category }}<br /><small
              >Adult screening estimate. BMI alone cannot determine health.</small
            >
          </div>
        </template>
      </div>
    </details>
    <label class="choice"
      ><input type="checkbox" v-model="p.advice" />Show suggestions based on my logs</label
    >
  </div>
</template>
