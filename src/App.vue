<script>
import Canvas from './components/Canvas.vue';
import Modules from './components/Modules.vue';
import Sidebar from './components/Sidebar.vue';
import Control from './components/Control.vue';
import Create from './components/Create.vue';
import ToastNotification from './components/ToastNotification.vue';
import { createModule, moduleNameExists, refreshCanvas, getActiveEditModuleData, updateCustomModule } from './sim.js';

const DEFAULT_MODULE_COLOR = '#455a64';

export default {
  components: { Canvas, Modules, Sidebar, Control, Create, ToastNotification },
  data() {
    return {
      showCreateComponent: false,
      darkMode: false,
      toastVisible: false,
      toastMessage: '',
      toastTimeoutId: null,
      toastSequence: 0,
      createModalMode: 'create',
      modalInitialModuleName: '',
      modalInitialModuleColor: DEFAULT_MODULE_COLOR,
      editTargetModuleName: ''
    };
  },
  mounted() {
    const saved = localStorage.getItem('darkMode');
    if (saved !== null) {
      this.darkMode = saved === 'true';
    } else {
      this.darkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    this.applyDarkMode();
  },
  beforeUnmount() {
    if (this.toastTimeoutId) {
      clearTimeout(this.toastTimeoutId);
      this.toastTimeoutId = null;
    }
  },
  watch: {
    darkMode(val) {
      localStorage.setItem('darkMode', val);
      this.applyDarkMode();
    }
  },
  methods: {
    applyDarkMode() {
      document.documentElement.classList.toggle('dark', this.darkMode);
    },
    toggleDarkMode() {
      this.darkMode = !this.darkMode;
    },
    displayModuleDetails(key) {
      this.$refs.sidebar.displayModuleDetails(key);
    },
    resetCreateModalState() {
      this.createModalMode = 'create';
      this.modalInitialModuleName = '';
      this.modalInitialModuleColor = DEFAULT_MODULE_COLOR;
      this.editTargetModuleName = '';
    },
    showCreateModal(payload = {}) {
      const isEditMode = payload?.mode === 'edit';

      if (isEditMode) {
        const activeEditData = getActiveEditModuleData();
        if (!activeEditData) {
          this.showToast('No editable module found for this tab');
          return;
        }

        this.createModalMode = 'edit';
        this.modalInitialModuleName = activeEditData.moduleName;
        this.modalInitialModuleColor = activeEditData.moduleColor;
        this.editTargetModuleName = activeEditData.moduleName;
      } else {
        this.resetCreateModalState();
      }

      this.showCreateComponent = true;
    },
    handleCreateCancel() {
      this.showCreateComponent = false;
      this.resetCreateModalState();
    },
    handleModuleSubmit(moduleData) {
      if (this.createModalMode === 'edit') {
        const result = updateCustomModule(
          this.editTargetModuleName,
          moduleData.name,
          moduleData.color
        );

        if (!result?.success) {
          if (result?.reason === 'name-exists') {
            this.showToast('Module name already exists');
          } else {
            this.showToast('Module update failed');
          }
          return;
        }

        this.showCreateComponent = false;
        this.resetCreateModalState();
        this.showToast('Module Updated');
        return;
      }

      if (moduleNameExists(moduleData.name)) {
        this.showToast('Module name already exists');
        return;
      }

      const createdModule = createModule(moduleData.name, moduleData.color);
      if (!createdModule) {
        this.showToast('Module creation failed');
        return;
      }

      this.showCreateComponent = false;
      this.resetCreateModalState();
      refreshCanvas();
      this.showToast('Module Created');
    },
    showToast(message) {
      if (this.toastTimeoutId) {
        clearTimeout(this.toastTimeoutId);
        this.toastTimeoutId = null;
      }

      const sequence = ++this.toastSequence;
      this.toastVisible = false;
      this.toastMessage = message;

      this.$nextTick(() => {
        if (sequence !== this.toastSequence) {
          return;
        }

        this.toastVisible = true;
        this.toastTimeoutId = setTimeout(() => {
          if (sequence !== this.toastSequence) {
            return;
          }
          this.toastVisible = false;
          this.toastTimeoutId = null;
        }, 4000);
      });
    },
  },
};
</script>

<template>
  <div class="layout">
    <div class="canvas-section">
      <Canvas @moduleSelected="displayModuleDetails" @toggleDarkMode="toggleDarkMode" @notify="showToast" :darkMode="darkMode" />
      <Control @showCreateModal="showCreateModal" />
      <Modules @notify="showToast" />
      <Sidebar ref="sidebar" @notify="showToast" />
    </div>
    
    <!-- Create Module Modal -->
    <Create 
      :isVisible="showCreateComponent"
      :mode="createModalMode"
      :initialModuleName="modalInitialModuleName"
      :initialModuleColor="modalInitialModuleColor"
      @cancel="handleCreateCancel"
      @submit="handleModuleSubmit"
    />

    <ToastNotification :visible="toastVisible" :message="toastMessage" />
  </div>
</template>

<style>
/* === LIGHT MODE (default) CSS VARIABLES === */
:root {
  /* Canvas / layout */
  --bg-body: #353535;
  --bg-canvas-section: #666;
  --bg-canvas: #fdfdfd;
  --canvas-grid-color: #e0e0e0;

  /* Tab bar */
  --tab-bar-bg: #2d2d2d;
  --tab-bar-border: #444;
  --tab-bg: #3a3a3a;
  --tab-bg-hover: #4a4a4a;
  --tab-color: #cccccc;
  --tab-color-hover: #ffffff;
  --tab-active-bg: #fdfdfd;
  --tab-active-color: #333333;
  --tab-edit-bg: #1e1e1e;
  --tab-edit-color: #ffffff;
  --tab-rename-bg: #1e1e1e;
  --tab-rename-color: #ffffff;
  --tab-close-color: #999;
  --new-tab-bg: #444444;
  --new-tab-color: #cccccc;
  --icon-btn-bg: #444444;
  --icon-btn-color: #cccccc;

  /* Control panel */
  --ctrl-bg: rgba(255, 255, 255, 0.9);
  --ctrl-border: rgba(226, 232, 240, 0.8);
  --ctrl-btn-bg: rgba(255, 255, 255, 0.9);
  --ctrl-btn-border: #e1e5e9;
  --ctrl-btn-color: #4a5568;
  --ctrl-btn-hover-bg: #f8f9fa;
  --ctrl-btn-hover-border: #cbd5e0;
  --ctrl-btn-hover-color: #2d3748;
  --ctrl-display-bg: #f8f8f8;
  --ctrl-display-border: #d0d0d0;
  --ctrl-display-color: #333;
  --ctrl-separator: #e1e5e9;

  /* Modules panel */
  --mod-panel-bg: rgba(255, 255, 255, 0.65);
  --mod-panel-border: rgba(226, 232, 240, 0.9);
  --mod-toggle-bg: rgba(255, 255, 255, 0.7);
  --mod-tab-row-bg: rgba(248, 250, 252, 0.8);
  --mod-tab-row-border: rgba(203, 213, 224, 0.8);
  --mod-tab-bg: rgba(255, 255, 255, 0.8);
  --mod-tab-border: rgba(203, 213, 224, 0.6);
  --mod-tab-color: #4a5568;
  --mod-tab-hover-bg: rgba(248, 250, 252, 0.95);
  --mod-tab-hover-color: #2d3748;
  --mod-tab-active-bg: rgba(255, 255, 255, 0.95);
  --mod-tab-active-color: #1e40af;
  --mod-item-bg: rgba(255, 255, 255, 0.9);
  --mod-item-border: rgba(226, 232, 240, 0.8);
  --mod-item-hover-bg: rgba(248, 250, 252, 0.95);
  --mod-item-hover-border: #94a3b8;
  --mod-name-color: #374151;
  --mod-arrow-bg: rgba(255, 255, 255, 0.9);
  --mod-arrow-border: rgba(226, 232, 240, 0.8);
  --mod-arrow-color: #4a5568;
  --mod-arrow-disabled-bg: rgba(248, 250, 252, 0.6);
  --mod-arrow-disabled-color: #a0aec0;
  --mod-tab-text-color: #333;

  /* Sidebar */
  --side-bg: rgba(255, 255, 255, 0.65);
  --side-border: rgba(226, 232, 240, 0.9);
  --side-detail-bg: rgba(255, 255, 255, 0.9);
  --side-detail-border: rgba(203, 213, 224, 0.8);
  --side-title-color: #444;
  --side-text-color: #555;
  --side-close-bg: rgba(255, 255, 255, 0.9);
  --side-close-border: rgba(226, 232, 240, 0.8);
  --side-close-color: #64748b;
  --side-btn-bg: rgba(255, 255, 255, 0.9);
  --side-btn-border: rgba(226, 232, 240, 0.8);
  --side-btn-color: #4a5568;
  --side-detail-divider: rgba(228, 228, 228, 0.8);

  /* Create modal */
  --modal-overlay: rgba(0, 0, 0, 0.5);
  --modal-bg: rgba(255, 255, 255, 0.98);
  --modal-border: rgba(226, 232, 240, 0.9);
  --modal-title-color: #333;
  --modal-label-color: #444;
  --modal-input-bg: rgba(255, 255, 255, 0.9);
  --modal-input-border: rgba(226, 232, 240, 0.8);
  --modal-input-color: #333;
  --modal-close-color: #666;
  --modal-cancel-bg: rgba(255, 255, 255, 0.9);
  --modal-cancel-border: #94a3b8;
  --modal-cancel-color: #64748b;

  /* Trash */
  --trash-bg: #f8f8f8;
  --trash-border: #ccc;
}

/* === DARK MODE CSS VARIABLES === */
:root.dark {
  --bg-body: #1a1a2e;
  --bg-canvas-section: #1e1e2e;
  --bg-canvas: #252538;
  --canvas-grid-color: #333350;

  --tab-bar-bg: #16162a;
  --tab-bar-border: #2a2a45;
  --tab-bg: #1e1e35;
  --tab-bg-hover: #2a2a48;
  --tab-color: #a0a0c0;
  --tab-color-hover: #e0e0ff;
  --tab-active-bg: #2d2d4a;
  --tab-active-color: #e8e8ff;
  --tab-edit-bg: #1a1a30;
  --tab-edit-color: #c0c0e0;
  --tab-rename-bg: #1a1a30;
  --tab-rename-color: #e0e0ff;
  --tab-close-color: #777799;
  --new-tab-bg: #2a2a48;
  --new-tab-color: #a0a0c0;
  --icon-btn-bg: #2a2a48;
  --icon-btn-color: #a0a0c0;

  --ctrl-bg: rgba(30, 30, 52, 0.92);
  --ctrl-border: rgba(60, 60, 100, 0.6);
  --ctrl-btn-bg: rgba(35, 35, 60, 0.9);
  --ctrl-btn-border: #3a3a60;
  --ctrl-btn-color: #b0b0d0;
  --ctrl-btn-hover-bg: #33335a;
  --ctrl-btn-hover-border: #5050a0;
  --ctrl-btn-hover-color: #e0e0ff;
  --ctrl-display-bg: #2a2a48;
  --ctrl-display-border: #3a3a60;
  --ctrl-display-color: #c0c0e0;
  --ctrl-separator: #3a3a60;

  --mod-panel-bg: rgba(30, 30, 52, 0.85);
  --mod-panel-border: rgba(60, 60, 100, 0.7);
  --mod-toggle-bg: rgba(30, 30, 52, 0.8);
  --mod-tab-row-bg: rgba(25, 25, 45, 0.8);
  --mod-tab-row-border: rgba(60, 60, 100, 0.6);
  --mod-tab-bg: rgba(35, 35, 60, 0.8);
  --mod-tab-border: rgba(60, 60, 100, 0.5);
  --mod-tab-color: #9090b0;
  --mod-tab-hover-bg: rgba(45, 45, 75, 0.9);
  --mod-tab-hover-color: #c0c0e0;
  --mod-tab-active-bg: rgba(50, 50, 85, 0.95);
  --mod-tab-active-color: #7db3ff;
  --mod-item-bg: rgba(35, 35, 60, 0.9);
  --mod-item-border: rgba(60, 60, 100, 0.6);
  --mod-item-hover-bg: rgba(45, 45, 75, 0.95);
  --mod-item-hover-border: #6060a0;
  --mod-name-color: #c0c0e0;
  --mod-arrow-bg: rgba(35, 35, 60, 0.9);
  --mod-arrow-border: rgba(60, 60, 100, 0.6);
  --mod-arrow-color: #9090b0;
  --mod-arrow-disabled-bg: rgba(25, 25, 45, 0.6);
  --mod-arrow-disabled-color: #505070;
  --mod-tab-text-color: #c0c0e0;

  --side-bg: rgba(30, 30, 52, 0.85);
  --side-border: rgba(60, 60, 100, 0.7);
  --side-detail-bg: rgba(35, 35, 60, 0.9);
  --side-detail-border: rgba(60, 60, 100, 0.6);
  --side-title-color: #c0c0e0;
  --side-text-color: #a0a0c0;
  --side-close-bg: rgba(35, 35, 60, 0.9);
  --side-close-border: rgba(60, 60, 100, 0.6);
  --side-close-color: #9090b0;
  --side-btn-bg: rgba(35, 35, 60, 0.9);
  --side-btn-border: rgba(60, 60, 100, 0.6);
  --side-btn-color: #b0b0d0;
  --side-detail-divider: rgba(60, 60, 100, 0.5);

  --modal-overlay: rgba(0, 0, 0, 0.7);
  --modal-bg: rgba(30, 30, 52, 0.98);
  --modal-border: rgba(60, 60, 100, 0.7);
  --modal-title-color: #e0e0ff;
  --modal-label-color: #c0c0e0;
  --modal-input-bg: rgba(25, 25, 45, 0.9);
  --modal-input-border: rgba(60, 60, 100, 0.6);
  --modal-input-color: #e0e0ff;
  --modal-close-color: #9090b0;
  --modal-cancel-bg: rgba(35, 35, 60, 0.9);
  --modal-cancel-border: #5050a0;
  --modal-cancel-color: #a0a0c0;

  --trash-bg: #2a2a48;
  --trash-border: #3a3a60;
}

html, body, #app {
  height: 100%;
  width: 100%;
  margin: 0;
  padding: 0;
  background-color: var(--bg-body);
  overflow: hidden;
  font-family: "Segoe UI", sans-serif;
}

/* === MAIN LAYOUT === */
.layout {
  height: 100vh;
  width: 100%;
  user-select: none;
}

/* === CANVAS AREA === */
.canvas-section {
  height: 100vh;
  width: 100%;
  overflow: hidden;
  position: relative;
  background: var(--bg-canvas-section);
}
</style>
