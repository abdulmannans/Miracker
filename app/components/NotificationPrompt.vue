<script setup lang="ts">
import { blockedHelp, deviceMode, deviceWarning, enableDevice, promptKey, supported } from '~/utils/device'
import { offline } from '~/utils/offline'

const props = defineProps<{ scope: string }>()
defineEmits<{ schedule: [] }>()
const permission = ref<NotificationPermission>()
const hidden = ref(false)
const busy = ref(false)
const attempted = ref(false)
const error = ref('')
function update() {
  permission.value = supported() ? Notification.permission : undefined
  hidden.value = localStorage.getItem(promptKey(props.scope)) === 'hidden'
}
onMounted(() => {
  update()
  window.addEventListener('focus', update)
})
onUnmounted(() => window.removeEventListener('focus', update))
function dismiss() {
  hidden.value = true
  if (deviceMode.value === 'off') localStorage.setItem(promptKey(props.scope), 'hidden')
  else attempted.value = false
}
async function enable() {
  busy.value = attempted.value = true
  error.value = ''
  try {
    await enableDevice(props.scope)
  } catch (e) {
    error.value = message(e)
  } finally {
    busy.value = false
    update()
  }
}
</script>

<template>
  <aside
    v-if="permission && !offline && !hidden && (deviceMode === 'off' || attempted)"
    class="notify-prompt"
    aria-label="Routine notifications"
  >
    <div role="status">
      <template v-if="busy">
        <b>Setting up notifications…</b>
        <p class="mi-note">If prompted, choose Allow. In Chrome, look for a bell beside the address bar.</p>
      </template>
      <template v-else-if="deviceMode !== 'off'">
        <b>{{
          deviceMode === 'push' ? 'Background reminders on' : 'Reminders work while Miracker is open'
        }}</b>
        <p class="mi-note">{{ deviceWarning || 'Your reminder schedule is unchanged.' }}</p>
      </template>
      <template v-else-if="permission === 'denied'">
        <b>Notifications are blocked</b>
        <p class="mi-note">{{ blockedHelp }}</p>
      </template>
      <template v-else>
        <b>Get routine reminders on this device?</b>
        <p class="mi-note">
          {{
            error ||
            (attempted && deviceWarning) ||
            'Only reminders you schedule. Health details stay out of alerts.'
          }}
        </p>
      </template>
    </div>
    <div class="actions">
      <button v-if="deviceMode !== 'off' && !busy" type="button" class="outline" @click="$emit('schedule')">
        Reminder schedule
      </button>
      <button v-else type="button" class="mi-cta" :disabled="busy" @click="enable">
        {{ permission === 'denied' ? 'Check permission' : 'Enable notifications' }}
      </button>
      <button type="button" class="link" :disabled="busy" @click="dismiss">
        {{ deviceMode === 'off' ? 'Not now' : 'Done' }}
      </button>
    </div>
  </aside>
</template>

<style scoped>
.notify-prompt {
  border-block: var(--thin);
  padding: 16px 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 24px;
}
.notify-prompt .mi-note {
  margin: 4px 0 0;
}
.notify-prompt .actions {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
}
.notify-prompt .link {
  min-height: 44px;
}
</style>
