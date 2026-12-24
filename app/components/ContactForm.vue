<script setup lang="ts">
import { topics, messageLimit } from '#shared/contact'
const topic = ref<string>(topics[0])
const email = ref('')
const body = ref('')
const website = ref('')
const pending = ref(false)
const error = ref('')
const ticket = ref('')
const status = ref<HTMLElement>()
async function submit() {
  if (pending.value) return
  pending.value = true
  error.value = ''
  try {
    const result = await rawSend<{ id: string }>('/api/support', {
      email: email.value,
      topic: topic.value,
      message: body.value,
      website: website.value,
    })
    ticket.value = result.id
    body.value = email.value = ''
    await nextTick()
    status.value?.focus()
  } catch (e) {
    error.value = message(e)
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <section>
    <div v-if="ticket" tabindex="-1" role="status" ref="status">
      <p class="lead">We received your request.</p>
      <p>
        Keep this reference for follow-up <b class="mi-code">{{ ticket }}</b>. The operator can reply by
        email. Account changes require a separate ownership check.
      </p>
      <a href="/">Return to Miracker</a>
    </div>
    <template v-else>
      <p class="lead">
        Send a private message to the Miracker operator. You can use this form even if you can’t sign in.
      </p>
      <form class="stack" @submit.prevent="submit">
        <label
          >Reply email<input type="email" required v-model.trim="email" autocomplete="email" maxlength="254"
        /></label>
        <label
          >Topic<select v-model="topic">
            <option v-for="item in topics" :key="item">{{ item }}</option>
          </select></label
        >
        <label
          >Message<textarea
            v-model="body"
            required
            minlength="5"
            :maxlength="messageLimit"
            aria-describedby="safety"
            autocomplete="off"
          ></textarea>
          <small class="support-count"
            ><span id="safety">Leave out passwords, sign-in codes, medical details and reports.</span
            ><span>{{ body.length }}/{{ messageLimit }}</span></small
          >
        </label>
        <input
          type="text"
          v-model="website"
          tabindex="-1"
          hidden
          aria-hidden="true"
          autocomplete="off"
          name="website"
        />
        <small
          >This inbox is for support and privacy requests. It cannot provide medical help. See our
          <a href="/privacy">Privacy policy</a>.</small
        >
        <div role="alert" v-if="error">{{ error }}</div>
        <button class="mi-cta" type="submit" :disabled="pending">
          {{ pending ? 'Sending…' : 'Send message' }}
        </button>
      </form>
    </template>
  </section>
</template>
