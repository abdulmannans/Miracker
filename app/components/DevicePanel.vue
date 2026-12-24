<script setup lang="ts">
import type { Account } from '#shared/health'
import { enableOffline, disableOffline, trusted, queued, offline } from '~/utils/offline'
import { supported, deviceMode, deviceWarning, enableDevice, disableDevice, testDevice } from '~/utils/device'
const props = defineProps<{ user: Account }>()
const available = ref(false),
  busy = ref(false),
  error = ref(''),
  status = ref('')
onMounted(() => (available.value = supported()))
async function run(action: () => Promise<void>, success = '') {
  busy.value = true
  error.value = status.value = ''
  try {
    await action()
    status.value = success
  } catch (e) {
    error.value = message(e)
  } finally {
    busy.value = false
  }
}
</script>
<template>
  <section class="device">
    <h2>This device</h2>
    <p class="mi-note">
      These switches apply immediately to this browser. Use Review changes below to save schedule edits.
    </p>
    <div class="mi-datarow">
      <div>
        <b>Web notifications</b
        ><small>{{
          !available
            ? 'Unavailable on this browser'
            : deviceMode === 'push'
              ? 'Background reminders on'
              : deviceMode === 'open'
                ? 'While Miracker is open'
                : 'Off'
        }}</small>
      </div>
      <button
        v-if="deviceMode === 'off'"
        type="button"
        class="outline"
        :disabled="busy || !available || offline"
        @click="run(() => enableDevice(user.scope!))"
      >
        Enable notifications
      </button>
      <button
        v-else
        type="button"
        class="outline"
        :disabled="busy || offline"
        @click="run(() => disableDevice(user.scope!))"
      >
        Turn off
      </button>
    </div>
    <div class="actions" v-if="deviceMode !== 'off'">
      <button
        type="button"
        class="link small-action"
        :disabled="busy"
        @click="run(testDevice, 'Test sent to this browser.')"
      >
        Send test notification
      </button>
      <button
        v-if="deviceMode === 'open'"
        type="button"
        class="link small-action"
        :disabled="busy || offline"
        @click="run(() => enableDevice(user.scope!))"
      >
        Retry background setup
      </button>
    </div>
    <p class="mi-note">
      Private reminders say “Open your daily routine to check in.” Delivery depends on your device, connection
      and a signed-in session. Keep a separate alarm for time-critical doses.
    </p>
    <p v-if="deviceWarning" class="mi-note">{{ deviceWarning }}</p>
    <div class="mi-datarow">
      <div>
        <b>Offline access</b><small>{{ trusted ? 'Saved on this device' : 'Off' }}</small>
      </div>
      <button
        v-if="trusted"
        type="button"
        class="outline"
        :disabled="busy || !!queued || offline"
        @click="run(() => disableOffline(user.scope!))"
      >
        Remove offline data
      </button>
      <button
        v-else
        type="button"
        class="outline"
        :disabled="busy || offline"
        @click="run(() => enableOffline(user), 'Ready for offline use.')"
      >
        Enable offline
      </button>
    </div>
    <p class="mi-note">
      Only enable on a private device. A copy of your account and health records will be readable by anyone
      using this browser profile. Open Miracker online to sync. Signing out removes the offline copy.
    </p>
    <div v-if="busy || status" role="status">{{ busy ? 'Updating device…' : status }}</div>
    <div v-if="error" role="alert">{{ error }}</div>
  </section>
</template>
