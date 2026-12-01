<!-- Who made this and where it came from. The tool is a course version of
 Alan Ward's honours thesis project, so the credit and the link to his
 repository belong in the app itself, not only in the README. -->
<template>
  <div
    v-if="isVisible"
    class="about-modal-overlay"
    @click.self="close"
  >
    <div
      class="about-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="about-title"
    >
      <button class="close-btn" @click="close" title="Close">×</button>

      <div class="modal-content">
        <h3 id="about-title">LogicLab</h3>

        <p class="tagline">A digital logic simulator for teaching.</p>

        <p>
          Originally created by
          <a
            href="https://github.com/Alan-Ward/Honours-Thesis-Alan"
            target="_blank"
            rel="noopener noreferrer"
          >Alan Ward</a>
          as an honours thesis project, which is where the name and the
          original simulator, canvas, and module system come from.
        </p>

        <p>
          <a
            class="repo-link"
            href="https://github.com/Alan-Ward/Honours-Thesis-Alan"
            target="_blank"
            rel="noopener noreferrer"
          >Alan's original repository ↗</a>
        </p>

        <p class="footnote">
          This is the course version used in CSCI 1050U, continuing from
          Alan's work. MIT licensed.
        </p>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'About',
  props: {
    isVisible: {
      type: Boolean,
      default: false
    }
  },
  watch: {
    isVisible(nowVisible) {
      // Escape closes the dialog, as it does in the create/edit modal. That
      // one listens on its text field; this one has nothing to focus, so the
      // listener goes on the document while the dialog is open.
      if (nowVisible) {
        document.addEventListener('keydown', this.handleKeydown);
      } else {
        document.removeEventListener('keydown', this.handleKeydown);
      }
    }
  },
  beforeUnmount() {
    document.removeEventListener('keydown', this.handleKeydown);
  },
  methods: {
    handleKeydown(event) {
      if (event.key === 'Escape') {
        this.close();
      }
    },
    close() {
      this.$emit('close');
    }
  }
};
</script>

<style scoped>
.about-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--modal-overlay);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(3px);
  padding: 20px;
  box-sizing: border-box;
}

.about-modal {
  background: var(--modal-bg);
  backdrop-filter: blur(10px);
  border: 2px solid var(--modal-border);
  border-radius: 16px;
  padding: 24px;
  width: 380px;
  max-width: calc(100vw - 40px);
  max-height: calc(100vh - 40px);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.25);
  position: relative;
  animation: modalAppear 0.3s ease-out;
  overflow-y: auto;
  box-sizing: border-box;
}

@keyframes modalAppear {
  from {
    opacity: 0;
    transform: scale(0.9) translateY(-20px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

.close-btn {
  position: absolute;
  top: 12px;
  right: 16px;
  background: none;
  border: none;
  font-size: 24px;
  font-weight: bold;
  color: var(--modal-close-color);
  cursor: pointer;
  padding: 4px;
  line-height: 1;
  transition: color 0.2s ease;
}

.close-btn:hover {
  color: #d32f2f;
}

.modal-content h3 {
  margin: 0 0 4px 0;
  font-size: 22px;
  font-weight: 600;
  color: var(--modal-title-color);
  text-align: center;
}

.tagline {
  margin: 0 0 20px 0;
  text-align: center;
  font-size: 13px;
  color: var(--modal-label-color);
  opacity: 0.85;
}

.modal-content p {
  margin: 0 0 14px 0;
  font-size: 14px;
  line-height: 1.5;
  color: var(--modal-label-color);
}

.modal-content a {
  color: #3b82f6;
  text-decoration: none;
  font-weight: 500;
}

.modal-content a:hover {
  text-decoration: underline;
}

.repo-link {
  display: inline-block;
  padding: 8px 14px;
  border: 2px solid #3b82f6;
  border-radius: 8px;
  font-size: 13px;
  transition: all 0.2s ease;
}

.repo-link:hover {
  background: #3b82f6;
  color: white;
  text-decoration: none;
}

.footnote {
  margin-bottom: 0;
  padding-top: 14px;
  border-top: 1px solid var(--modal-border);
  font-size: 12px;
  opacity: 0.8;
}
</style>
