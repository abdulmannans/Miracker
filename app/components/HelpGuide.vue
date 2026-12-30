<script setup lang="ts">
const props = defineProps<{ topic: string }>()
const emit = defineEmits<{ back: [] }>()
const q = ref('')
const guide = [
  [
    'consistency',
    'Exercise progression and approval',
    'Progress compares your scheduled exercise sessions with complete check-ins across two seven-day periods ending yesterday. Miracker uses 80% for each activity per period as an app rule. Unlogged sessions stay unknown and provide no evidence for advancement. Short walks count as minutes. Review a one or two minute increase or a strength slot. Nothing changes until you approve. Wait 14 days after changes or seven after keeping your plan. Ask a professional which activities suit your situation.',
    'https://www.cdc.gov/physical-activity-basics/overcoming-barriers/',
  ],
  [
    'medicine',
    'Medication and missed doses',
    'Add the schedule you were prescribed under Customize. Use a separate slot for each time. A blank record is unlogged. Only you can mark it taken or missed. Use Progress to select the scheduled day, then enter the actual time. Confirm the link if it was after midnight. Follow your prescription and ask your pharmacist about missed doses.',
    'https://medlineplus.gov/ency/patientinstructions/000535.htm',
  ],
  [
    'notifications',
    'Notifications and quiet hours',
    'Choose Enable notifications on Today or under Customize → This device. Allow access in the browser prompt. If Chrome shows a bell in the address bar, select it to respond. Choose times and weekdays separately under Customize and approve your schedule. Reminders skip completed items, rest days and quiet hours. Background delivery needs a running server, permission and connectivity. The test button checks local permission.',
  ],
  [
    'offline',
    'Offline access and syncing',
    'Enable offline on a private device while online. A local copy lets you view records and log tasks, counters, doses and manual readings. Reopen online to sync. Review conflicts before replacing a value. Sign-in, profile changes, approvals and CSV imports need a connection. Clearing browser data deletes unsynced edits.',
  ],
  [
    'LDL',
    'LDL cholesterol',
    'Low-density lipoprotein carries cholesterol in blood. Higher levels can contribute to buildup in arteries. “Calculated” means the lab estimated the value from other tests.',
    'cholesterol-levels',
  ],
  [
    'HDL',
    'HDL cholesterol',
    'High-density lipoprotein helps carry cholesterol back to the liver. Review HDL alongside the other results on the report.',
    'cholesterol-levels',
  ],
  [
    'triglycerides',
    'Triglycerides',
    'A type of fat in blood. The body stores energy it does not use right away as triglycerides. Check the sample date and lab instructions when comparing tests.',
    'triglycerides-test',
  ],
  [
    'HbA1c',
    'HbA1c or A1C',
    'The percentage of hemoglobin with glucose attached. It reflects average blood glucose over roughly three months.',
    'hemoglobin-a1c-hba1c-test',
  ],
  [
    'AST',
    'AST or SGOT',
    'Aspartate aminotransferase is an enzyme found in the liver, muscles and other tissues. A result alone cannot tell you the cause of a change.',
    'ast-test',
  ],
  [
    'vitamin_D_25_OH',
    'Vitamin D · 25-OH',
    'This test measures the main circulating form of vitamin D. It helps assess vitamin D status.',
    'vitamin-d-test',
  ],
  [
    'vitamin_B12',
    'Vitamin B12',
    'A vitamin involved in nerve function and making red blood cells. Compare results with the reporting lab’s interval.',
    'vitamin-b-test',
  ],
  [
    'BMI',
    'Body mass index (BMI)',
    'Weight in kilograms divided by height in metres squared. For ages 20 and over, below 18.5 is underweight, 18.5 to below 25 is healthy weight, 25 to below 30 is overweight, and 30 or more is obesity. BMI is a screening measure and does not distinguish fat from muscle. Use it with other information.',
    'https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html',
  ],
  [
    'ranges',
    'Units and reference ranges',
    'mg/dL means milligrams per decilitre, ng/mL and pg/mL are nanograms and picograms per millilitre, and U/L is units per litre. Ranges come from the report and can vary between labs. A value outside an interval is not a diagnosis. Discuss results with a clinician.',
    'how-to-understand-your-lab-results',
  ],
  [
    'height weight',
    'Height and weight',
    'Use centimetres for height and kilograms for weight. When adult BMI is enabled, Health uses the latest saved measurement of each.',
  ],
  ['resting_hr', 'Resting HR', 'Heart rate while at rest, measured in beats per minute (bpm).'],
  [
    'walk_duration walk_distance steps row_repetitions',
    'Walking, steps and repetitions',
    'Use minutes for walking time, metres for distance, and a count for steps or exercise repetitions. A directly recorded walking duration takes precedence over checklist estimates for that date.',
  ],
  [
    'sleep stress',
    'Sleep and stress',
    'Tap Going to bed and I woke up on Today. Progress shows time in bed by bedtime date, separate from manual sleep readings in hours. The timer cannot measure sleep stages. Stress is your own rating from 1 (very low) to 5 (very high). Missing days stay blank.',
  ],
  [
    'routines',
    'Daily routine, schedule and hydration',
    'Customize controls your activities. Tap the empty circle to check a task, or tap again to undo. For hydration, use the amount on the right for 250 ml increments. The 2 L marker is an app preset.',
  ],
  [
    'meals',
    'Swapping a meal',
    'Open the dish beside a meal and tap Swap to browse matching options. Choose this meal saves it for this day. Selecting a dish and marking a meal complete are separate actions. The meal label uses your selected preferences. You can apply imported diet and cuisine values in Customize.',
  ],
  [
    'timer',
    'Evening walk timer',
    'Tap the timer beside a scheduled evening walk. Pause, resume or finish early. Closing the dialog keeps time in this browser. Confirm before midnight to save. The circle records the full planned walk manually when the timer is idle.',
  ],
  [
    'pins',
    'Pin a Health card',
    'Open a measurement and choose Pin card to move it ahead of other readings on this browser. Open the same card to unpin it.',
  ],
  [
    'cigarettes',
    'Cigarettes and smoke-free days',
    'Use + or − for each size, or record zero explicitly. Set prices in rupees per cigarette on Today. New prices apply from the start of that day. Progress excludes cigarettes without a known size and price from spending. Days with no log are excluded from averages. A recorded zero completes the smoke-free task. Correcting it to a positive count reverses that check. Counting cigarettes itself carries no penalty. A daily count replaces the imported total in Progress.',
  ],
  [
    'diet cuisine',
    'Meals, diet and allergies',
    'A diet controls which foods can be used. Cuisine filters the styles of dishes. Swaps use the same exclusions. Check every ingredient and packaged label yourself. The app cannot verify cross-contact or certification.',
    'https://www.fda.gov/consumers/consumer-updates/have-food-allergies-read-label',
  ],
  [
    'faith',
    'Namaz, Jamaat and qaza',
    'Namaz is the daily prayer. Fajr, Dhuhr (Zuhr), Asr, Maghrib and Isha are its five daily entries. Jamaat means praying together. Masjid means mosque. Qaza records a prayer made up after its time. You choose the timing status yourself.',
  ],
  [
    'fast',
    'Zikr and fasting',
    'Zikr is remembrance, with an optional repetition counter. Planned fasts are reminders only. White days refer to the 13th, 14th and 15th of a Hijri month. Local observations may differ from a calculated calendar.',
  ],
  [
    'xp',
    'XP, streak and level',
    'XP means experience points. Complete a routine item for 10 XP and 20 evening walks for 50 extra. Each 100 XP adds a level. A streak counts consecutive days with routine check-ins. Undoing an entry reverses that entry.',
  ],
  [
    'csv',
    'CSV imports and undo',
    'Download the template in Health. Keep one dated observation per row using its specified units. Preview before saving. Undo in import history removes only that batch.',
  ],
  [
    'advice',
    'How suggestions work',
    'Smoking comparisons use the last two complete seven-day windows with at least four logged days in each. A higher walking goal can appear after exceeding the target in both periods with at least three logged days in each. The proposed increase is capped at five minutes and at the lower recorded total. No language model reads your records. Suggestions describe logged patterns and do not prescribe treatment. You decide whether to change your routine.',
  ],
]
const matches = computed(() =>
  guide
    .filter((row) => row.slice(0, 3).join(' ').toLowerCase().includes(q.value.toLowerCase().trim()))
    .sort((a, b) => Number(isTopic(b[0]!)) - Number(isTopic(a[0]!))),
)
function isTopic(id: string) {
  return !!props.topic && id.split(' ').includes(props.topic)
}
const source = (s: string) => (s.startsWith('https') ? s : 'https://medlineplus.gov/lab-tests/' + s + '/')
</script>
<template>
  <section class="faq-home">
    <button v-if="topic" class="link small-action" @click="emit('back')">← Back to Health</button>
    <label
      >Search the guide<input v-model="q" type="search" placeholder="Try cholesterol, timer, XP or fasting"
    /></label>
    <p v-if="!matches.length" class="mi-note">No matching term. Try a shorter word.</p>
    <details v-for="item in matches" :key="item[0]" :open="isTopic(item[0]!) || matches.length === 1">
      <summary>{{ item[1] }}</summary>
      <p>{{ item[2] }}</p>
      <a v-if="item[3]" class="link" :href="source(item[3])" target="_blank" rel="noopener noreferrer"
        >{{ item[3].startsWith('https') ? 'Source' : 'MedlinePlus' }} ↗</a
      >
    </details>
  </section>
</template>
