<script setup lang="ts">
import { validDay, type Account } from '#shared/health'
import { allSections, sections, makeReport, reportText } from '#shared/report'
const props = defineProps<{ user: Account; today: string }>()
const open = ref(false)
const selected = ref([...allSections])
const days = ref(0)
const end = ref(props.today)
const format = ref('json')
function launch() {
  end.value = props.today
  open.value = true
}
const report = computed(() =>
  open.value && selected.value.length && validDay(end.value) && end.value <= props.today
    ? makeReport(props.user, end.value, days.value, selected.value)
    : null,
)
const readable = computed(() => (report.value ? reportText(report.value) : ''))
const preview = computed(() =>
  format.value === 'json' ? JSON.stringify(report.value, null, 2) : readable.value,
)
function download() {
  if (!report.value) return
  const link = document.createElement('a')
  const url = URL.createObjectURL(
    new Blob([preview.value], {
      type: format.value === 'json' ? 'application/json' : 'text/plain;charset=utf-8',
    }),
  )
  link.href = url
  link.download = 'miracker-' + end.value + '.' + format.value
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
function printReport() {
  window.print()
}
</script>
<template>
  <div class="mi-line export-row">
    <span class="mi-note">Your data · PDF, text or JSON</span>
    <button class="tool-button" @click="launch">Generate report</button>
  </div>
  <SheetDialog v-if="open" wide title="Generate report" @close="open = false">
    <div class="stack">
      <div class="report-options">
        <label
          >Period<select v-model="days">
            <option :value="0">All history</option>
            <option v-for="n in [7, 30, 90]" :key="n" :value="n">{{ n }} days</option>
          </select></label
        >
        <label>Through<input type="date" v-model="end" :max="today" required /></label>
      </div>
      <fieldset>
        <legend>Include in report</legend>
        <div class="report-options">
          <label class="choice" v-for="s in allSections" :key="s"
            ><input type="checkbox" v-model="selected" :value="s" />{{ sections[s] }}</label
          >
        </div>
      </fieldset>
      <p class="mi-note">
        Includes sensitive records and any notes you entered. Review before sharing. Your sign-in email is
        omitted. Nothing is uploaded automatically.
      </p>
      <template v-if="report">
        <label
          >File format<select v-model="format">
            <option value="json">JSON · structured data for AI</option>
            <option value="txt">Text · readable report</option>
          </select></label
        >
        <details>
          <summary>
            Preview · {{ report.readings.length }} readings, {{ report.checkins.length }} check-ins,
            {{ report.dailyLogs.length }} logs
          </summary>
          <pre>{{ preview }}</pre>
        </details>
        <div class="actions">
          <button class="mi-cta" @click="download">Download {{ format.toUpperCase() }}</button>
          <button class="tool-button" @click="printReport">Print / Save PDF</button>
        </div>
        <small
          >Attach the downloaded file to your AI chat. For PDF, choose Save as PDF in the print dialog.</small
        >
        <Teleport to="body">
          <pre id="miracker-print">{{ readable }}</pre>
        </Teleport>
      </template>
      <p v-else role="alert">
        {{ selected.length ? 'Choose a valid date up to today.' : 'Select at least one section.' }}
      </p>
    </div>
  </SheetDialog>
</template>
<style scoped>
.export-row {
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 24px;
}
.report-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.report-options .choice {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  cursor: pointer;
}
.choice input {
  flex-shrink: 0;
}
fieldset {
  border: 0;
  padding: 0;
  min-width: 0;
}
legend {
  margin-bottom: 12px;
  font-weight: 600;
}
summary {
  cursor: pointer;
  font-size: 14px;
}
details pre {
  margin-top: 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font: 12px/1.6 monospace;
  background: var(--panel);
  max-height: 36vh;
  overflow: auto;
  padding: 14px;
}
@media (max-width: 500px) {
  .report-options {
    grid-template-columns: 1fr;
  }
}
</style>
<style>
#miracker-print {
  display: none;
}
@media print {
  html:has(#miracker-print),
  body:has(#miracker-print) {
    overflow: visible !important;
    height: auto !important;
    background: white !important;
  }
  body:has(#miracker-print) > :not(#miracker-print) {
    display: none !important;
  }
  #miracker-print {
    display: block;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: black;
    font: 10pt/1.6 system-ui;
    margin: 0;
  }
}
</style>
