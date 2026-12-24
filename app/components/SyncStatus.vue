<script setup lang="ts">
import { syncing, queued, conflict, offline, resolveQueued } from '~/utils/offline'
const props = defineProps<{ reload: () => Promise<void> }>()
const open = ref(false)
const pending = ref(false)
const error = ref('')
async function decide(mine: boolean) {
  pending.value = true
  try {
    await resolveQueued(mine)
    await props.reload()
    open.value = false
  } catch (e) {
    error.value = message(e)
  } finally {
    pending.value = false
  }
}
</script>
<template>
  <div class="sync-banner" v-if="queued || conflict || offline || syncing">
    <span role="status"
      >{{
        syncing
          ? 'Syncing…'
          : conflict
            ? 'Review a conflicting entry'
            : offline
              ? 'Offline'
              : 'Waiting to sync'
      }}{{ queued ? ' · ' + queued + ' pending' : '' }}</span
    >
    <button v-if="conflict" class="link" @click="open = true">Review</button>
    <button v-else-if="!syncing" class="link" @click="reload()">Retry sync</button>
  </div>
  <SheetDialog v-if="conflict && open" title="Review entry" :busy="pending" @close="open = false">
    <p>{{ conflict.item.label }} · The account and this browser differ.</p>
    <div class="review-box">
      <small>On this device</small>{{ conflict.local }}<small>Saved online</small>{{ conflict.server }}
    </div>
    <p v-if="!conflict.canReplace">
      The latest schedule or reading prevents a direct replacement. Keep the online version and add a
      correction separately.
    </p>
    <p>Choosing a version removes the other pending value for this entry.</p>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="actions">
      <button type="button" class="outline" :disabled="pending || offline" @click="decide(false)">
        Keep online
      </button>
      <button
        v-if="conflict.canReplace"
        type="button"
        class="mi-cta"
        :disabled="pending || offline"
        @click="decide(true)"
      >
        Use this device
      </button>
    </div>
  </SheetDialog>
</template>
