<script setup lang="ts">
const features = [
  {
    name: 'Today',
    title: 'A checklist that fits your day.',
    text: 'Choose the habits you want to keep. Time a walk, swap a recipe or log a medication from one daily list.',
  },
  {
    name: 'Health',
    title: 'See what changed.',
    text: 'Add a reading or import a CSV. Compare each new measurement with your previous one, in the units you recorded.',
  },
  {
    name: 'Progress',
    title: 'Build up at your pace.',
    text: 'See your walking time across the week. Miracker suggests small changes based on what you complete. You decide when to move up.',
  },
]
const selected = ref(0)
const example = ref([
  { name: 'Morning walk', detail: '15 min', done: true },
  { name: 'Breakfast', detail: 'Vegetable poha', done: true },
  { name: 'Evening walk', detail: '10 min', done: false },
])
const readings = [
  ['Weight', '73.2', 'kg', '73.6'],
  ['Resting heart rate', '69', 'bpm', '71'],
  ['Walk distance', '780', 'm', '720'],
]
const walks = [10, 20, 15, 30, 10, 25, 15]
const chosen = ref<number>()
</script>
<template>
  <main class="welcome">
    <section class="intro" aria-labelledby="intro-title">
      <div class="intro-copy">
        <h1 id="intro-title">Your week,<br /><span>in motion.</span></h1>
        <p>Miracker brings your daily routine, walks and health readings together in one personal tracker.</p>
        <div class="intro-actions">
          <a href="/#signup" class="mi-cta"
            >Get started
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
              aria-hidden="true"
            >
              <path d="M3 10h14m-6-6 6 6-6 6" /></svg
          ></a>
          <a class="tour-link" href="#inside">Explore the tracker <span aria-hidden="true">↓</span></a>
        </div>
      </div>
      <MotionLoop />
    </section>
    <section class="inside" id="inside" aria-label="Explore the tracker">
      <div class="feature-copy">
        <div role="group" aria-label="Preview screen" class="feature-tabs">
          <button
            v-for="(item, i) in features"
            :key="item.name"
            :aria-pressed="selected === i"
            @click="selected = i"
          >
            {{ item.name }}
          </button>
        </div>
        <div aria-live="polite">
          <h2>{{ features[selected]!.title }}</h2>
          <p>{{ features[selected]!.text }}</p>
        </div>
      </div>
      <div class="sample" aria-label="Interactive example">
        <div class="sample-title">
          <span>{{ ['Daily routine', 'Latest readings', 'Walking'][selected] }}</span>
          <span class="mi-code">{{
            selected === 0
              ? example.filter((t) => t.done).length + ' / 3'
              : selected === 1
                ? 'Previous'
                : chosen == null
                  ? '125 min this week'
                  : walks[chosen] + ' min'
          }}</span>
        </div>
        <template v-if="selected === 0">
          <button
            class="sample-row"
            v-for="task in example"
            :key="task.name"
            :aria-pressed="task.done"
            @click="task.done = !task.done"
          >
            <span class="sample-tick"
              ><svg
                v-if="task.done"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                viewBox="0 0 15 15"
                aria-hidden="true"
              >
                <path d="m2 7 4 4 7-8" /></svg
            ></span>
            <span>{{ task.name }}</span><small>{{ task.detail }}</small>
          </button>
        </template>
        <template v-else-if="selected === 1">
          <div class="sample-row" v-for="[name, value, unit, prev] in readings" :key="name">
            <span>{{ name }}</span><b>{{ value }} {{ unit }}</b
            ><small>{{ prev }} {{ unit }}</small>
          </div>
        </template>
        <div class="sample-walk" v-else>
          <ThreadChart :values="walks" :selected="chosen" />
          <button
            v-for="(d, i) in ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']"
            :key="d"
            :aria-pressed="i === chosen"
            :aria-label="d + ' ' + walks[i] + ' minutes'"
            @click="chosen = i === chosen ? undefined : i"
          >
            {{ d }}
          </button>
        </div>
        <p class="mi-code">Example data · Changes stay in this preview</p>
      </div>
    </section>
    <section class="control">
      <h2>You choose what to track.</h2>
      <div>
        <p>
          Start with a walk. Add meals, measurements or reminders when you need them. Offline access is
          optional on each device.
        </p>
        <a class="link" href="/privacy">How Miracker uses your data <span aria-hidden="true">↗</span></a>
      </div>
    </section>
  </main>
</template>
