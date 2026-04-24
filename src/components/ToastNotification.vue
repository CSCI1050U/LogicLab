<!--Notification popup that apears at the bottom right of the screen-->
<template>
  <transition name="toast-fade">
    <div v-if="visible" class="toast-notification" role="status" aria-live="polite">
      {{ message }}
    </div>
  </transition>
</template>

<script>
export default {
  name: 'ToastNotification',
  props: {
    visible: {
      type: Boolean,
      default: false
    },
    message: {
      type: String,
      default: ''
    }
  }
};
</script>

<style scoped>
.toast-notification {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 2000;
  background: var(--ctrl-bg);
  color: var(--ctrl-display-color);
  border: 2px solid var(--ctrl-border);
  border-radius: 12px;
  padding: 14px 20px;
  min-width: 220px;
  font-size: 16px;
  font-weight: 600;
  backdrop-filter: blur(6px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
  pointer-events: none;
}

.toast-fade-enter-active,
.toast-fade-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}

.toast-fade-enter-from,
.toast-fade-leave-to {
  opacity: 0;
  transform: translateY(10px);
}
</style>
