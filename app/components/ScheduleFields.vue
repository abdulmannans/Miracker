<script setup lang="ts">
import { dayIn, weekdays, type Profile } from '#shared/health'
import { reminderTopics, quietAt, type Medicine, type Alerts } from '#shared/routine'
const props = defineProps<{ profile: Profile; meds: Medicine[]; alerts: Alerts; section: string }>()
const topics = computed(() => reminderTopics(props.profile))
function addMed() {
  props.meds.push({
    id: crypto.randomUUID(),
    name: '',
    dose: '',
    days: [...weekdays],
    start: dayIn(props.profile.zone),
    end: '',
    time: '',
  })
}
function addReminder(topic = Object.keys(topics.value)[0]!) {
  const med = props.meds.find((m) => 'dose:' + m.id === topic)
  props.alerts.items.push({
    id: crypto.randomUUID(),
    topic,
    time: med?.time || '09:00',
    days: [...(med?.days ?? weekdays)],
  })
}
function removeMed(m: Medicine) {
  props.meds.splice(props.meds.indexOf(m), 1)
  props.alerts.items = props.alerts.items.filter((r) => r.topic !== 'dose:' + m.id)
}
</script>
<template>
  <div class="extras schedules">
    <details :open="section === 'meds'">
      <summary>Medications · {{ meds.length }}</summary>
      <p>
        Use your prescription as written. Add a separate slot for each scheduled time. Removing a slot stops
        its reminders and keeps previous records.
      </p>
      <fieldset v-for="(m, i) in meds" :key="m.id" class="stack schedule">
        <div class="mi-line">
          <b>Medication {{ i + 1 }}</b
          ><button type="button" class="link" @click="removeMed(m)">Remove slot</button>
        </div>
        <label>Medicine name<input v-model.trim="m.name" maxlength="80" required autocomplete="off" /></label>
        <label
          >Prescribed dose or instructions<input
            v-model.trim="m.dose"
            maxlength="80"
            required
            autocomplete="off"
        /></label>
        <label>Scheduled time<input v-model="m.time" type="time" required /></label>
        <div class="pair">
          <label>First day<input type="date" v-model="m.start" required /></label
          ><label>Last day (optional)<input type="date" :min="m.start" v-model="m.end" /></label>
        </div>
        <fieldset>
          <legend>Scheduled days</legend>
          <div class="walk-days">
            <label v-for="d in weekdays" :key="d"
              ><input v-model="m.days" :value="d" class="sr-only" type="checkbox" />{{ d }}</label
            >
          </div>
        </fieldset>
        <button
          v-if="!alerts.items.some((r) => r.topic === 'dose:' + m.id)"
          type="button"
          class="outline"
          :disabled="!m.time"
          @click="addReminder('dose:' + m.id)"
        >
          Add reminder at dose time
        </button>
        <small v-else>Reminder added. Review its time and quiet hours below.</small>
      </fieldset>
      <button type="button" class="outline" :disabled="meds.length >= 30" @click="addMed">
        ＋ Add medication
      </button>
    </details>
    <details :open="section === 'alerts'">
      <summary>Reminder schedule · {{ alerts.items.length }}</summary>
      <p>
        Times follow {{ profile.zone }}. Completed items, rest days and quiet hours are skipped. Enable
        notifications separately on each device.
      </p>
      <label class="choice"><input v-model="alerts.quiet" type="checkbox" />Quiet hours</label>
      <div v-if="alerts.quiet" class="pair">
        <label>Quiet from<input v-model="alerts.from" type="time" required /></label
        ><label>Until<input v-model="alerts.until" type="time" required /></label>
      </div>
      <fieldset class="stack schedule" v-for="(r, i) in alerts.items" :key="r.id">
        <div class="mi-line">
          <b>Reminder {{ i + 1 }}</b
          ><button class="link" type="button" @click="alerts.items.splice(i, 1)">Remove reminder</button>
        </div>
        <label
          >Activity<select v-model="r.topic" required>
            <option v-if="!Object.hasOwn(topics, r.topic)" disabled :value="r.topic">
              Choose an active item
            </option>
            <option v-for="(label, k) in topics" :key="k" :value="k">{{ label }}</option>
          </select></label
        >
        <label>Reminder time<input type="time" v-model="r.time" required /></label>
        <small v-if="quietAt(alerts, r.time)">This reminder will be silenced during quiet hours.</small>
        <fieldset>
          <legend>Reminder days</legend>
          <div class="walk-days">
            <label v-for="d in weekdays" :key="d"
              ><input v-model="r.days" class="sr-only" type="checkbox" :value="d" />{{ d }}</label
            >
          </div>
        </fieldset>
      </fieldset>
      <button
        class="outline"
        type="button"
        :disabled="!Object.keys(topics).length || alerts.items.length >= 50"
        @click="addReminder()"
      >
        ＋ Add reminder
      </button>
    </details>
  </div>
</template>
