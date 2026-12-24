<script setup lang="ts">
const props = defineProps<{ title: string; wide?: boolean; busy?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
function close() {
  if (!props.busy) emit('close')
}
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>
<template>
  <dialog
    ref="dialog"
    :aria-label="title"
    class="sheet-dialog"
    :class="{ expanded: wide }"
    @cancel.prevent="close"
    @click.self="close"
  >
    <div class="sheet-body">
      <header class="mi-line">
        <h2>{{ title }}</h2>
        <button class="close-x" type="button" aria-label="Close dialog" :disabled="busy" @click="close">
          ×
        </button>
      </header>
      <slot />
    </div>
  </dialog>
</template>
