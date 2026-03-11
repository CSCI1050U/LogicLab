<template>
  <div>
    <div class="sidebar-container" v-if="selectedModule">
      <!-- Close Button -->
      <button class="close-btn" @click="closeSidebar" title="Close">
        ×
      </button>
      
      <!-- Sidebar Panel -->
      <div class="sidebar-panel">
        <div class="module-details">
          <h3>Module Details</h3>
          <p><strong>Type:</strong> {{ selectedModule.Truth }}</p>
          <p><strong>State:</strong> {{ selectedModule.State }}</p>
          <p><strong>Name:</strong> {{ selectedKey }}</p>

          <button
            v-if="selectedModule.Truth === 'IN'"
            @click="toggleInputState"
            class="toggle-btn"
          >
            Toggle Input
          </button>
          
          <button
            v-if="isCreatedModule"
            @click="editModule"
            class="edit-module-btn"
          >
            Edit Module
          </button>

          <button
            v-if="!isWirePort"
            @click="showLabelEditor"
            class="label-btn"
          >
            {{ selectedModule.Label ? 'Edit Label' : 'Add Label' }}
          </button>

          <button
            v-if="isWirePort"
            @click="deleteWirePort"
            class="delete-wire-port-btn"
          >
            Delete Wire Port
          </button>

          <button
            v-if="!isWirePort"
            @click="deleteSelectedModule"
            class="delete-module-btn"
          >
            Delete Module
          </button>
        </div>
      </div>
    </div>

    <!-- Label Modal -->
    <div v-if="showLabelModal" class="label-modal-overlay" @click.self="cancelLabelModal">
      <div class="label-modal">
        <h3>{{ selectedModule?.Label ? 'Edit Label' : 'Add Label' }}</h3>
        <input
          ref="labelInput"
          v-model="labelText"
          type="text"
          class="label-input"
          placeholder="Enter label..."
          maxlength="30"
          @keyup.enter="saveLabel"
          @keyup.esc="cancelLabelModal"
        />
        <div class="label-modal-actions">
          <button class="label-save-btn" @click="saveLabel">Save</button>
          <button class="label-cancel-btn" @click="cancelLabelModal">Cancel</button>
          <button v-if="selectedModule?.Label" class="label-remove-btn" @click="removeLabel">Remove</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { 
  SYSTEM, 
  TRUTHTABLE,
  createModule, 
  refreshCanvas, 
  updateCurrentNodes,
  createEditTab,
  setSelectedModule,
  deleteModuleAndConnections,
  setModuleLabel
} from '../sim.js';

export default {
  name: 'Sidebar',
  data() {
    return {
      selectedModule: null,
      selectedKey: null,
      showLabelModal: false,
      labelText: ''
    };
  },
  computed: {
    isCreatedModule() {
      if (!this.selectedModule || !this.selectedKey) return false;
      const truthType = this.selectedModule.Truth;
      return TRUTHTABLE[truthType] && TRUTHTABLE[truthType].Subsystem;
    },
    isWirePort() {
      if (!this.selectedModule) return false;
      return !!TRUTHTABLE[this.selectedModule.Truth]?.isWirePort;
    }
  },

  mounted() {
    // No need for complex callback system
  },

  methods: {
    closeSidebar() {
      this.selectedModule = null;
      this.selectedKey = null;
    },

    displayModuleDetails(key) {
      const module = SYSTEM[key];
      this.selectedModule = module ? module : null;
      this.selectedKey = key;
      
      // Register this module for updates during simulation
      setSelectedModule(key, () => {
        this.updateSelectedModuleInfo();
      });
      
      this.$forceUpdate();
    },

    updateSelectedModuleInfo() {
      if (this.selectedKey && SYSTEM[this.selectedKey]) {
        this.selectedModule = SYSTEM[this.selectedKey];
        this.$forceUpdate();
      }
    },

    toggleInputState() {
      if (this.selectedModule && this.selectedModule.Truth === "IN") {
        this.selectedModule.State = this.selectedModule.State === 1 ? 0 : 1;
        updateCurrentNodes(this.selectedKey, this.selectedModule.State);
        refreshCanvas();
        this.$forceUpdate();
      }
    },

    editModule() {
      if (this.selectedModule && this.selectedKey) {
        const truthType = this.selectedModule.Truth;
        createEditTab(truthType);
      }
    },

    deleteWirePort() {
      if (this.selectedKey && this.isWirePort) {
        deleteModuleAndConnections(this.selectedKey);
        this.closeSidebar();
        refreshCanvas();
      }
    },

    deleteSelectedModule() {
      if (this.selectedKey) {
        deleteModuleAndConnections(this.selectedKey);
        this.closeSidebar();
        refreshCanvas();
      }
    },

    showLabelEditor() {
      this.labelText = this.selectedModule?.Label || '';
      this.showLabelModal = true;
      this.$nextTick(() => {
        if (this.$refs.labelInput) {
          this.$refs.labelInput.focus();
          this.$refs.labelInput.select();
        }
      });
    },

    saveLabel() {
      if (this.selectedKey) {
        setModuleLabel(this.selectedKey, this.labelText.trim());
        this.updateSelectedModuleInfo();
      }
      this.showLabelModal = false;
      this.labelText = '';
    },

    cancelLabelModal() {
      this.showLabelModal = false;
      this.labelText = '';
    },

    removeLabel() {
      if (this.selectedKey) {
        setModuleLabel(this.selectedKey, '');
        this.updateSelectedModuleInfo();
      }
      this.showLabelModal = false;
      this.labelText = '';
    },
  },
};
</script>

<style scoped>

.sidebar-container {
  position: absolute;
  top: 50%;
  right: 16px;
  transform: translateY(-50%);
  z-index: 900;
  animation: slideLeft 0.3s ease-out;
}

.close-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  background: var(--side-close-bg);
  border: 2px solid var(--side-close-border);
  border-radius: 50%;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: bold;
  color: var(--side-close-color);
  cursor: pointer;
  transition: all 0.2s ease;
  z-index: 10;
  padding: 0;
  line-height: 1;
}

.close-btn:hover {
  background: #ff4757;
  border-color: #ff4757;
  color: white;
  transform: scale(1.1);
}

.sidebar-panel {
  background: var(--side-bg);
  backdrop-filter: blur(2px);
  border: 2px solid var(--side-border);
  border-radius: 16px;
  box-shadow: -8px 0 32px rgba(0, 0, 0, 0.12);
  width: 200px;
  max-height: 70vh;
  overflow-y: auto;
  padding: 40px 12px 12px 12px;
}

@keyframes slideLeft {
  from {
    opacity: 0;
    transform: translateX(20px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

button {
  padding: 10px 15px;
  font-size: 15px;
  border: 2px solid var(--side-btn-border);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  background: var(--side-btn-bg);
  color: var(--side-btn-color);
  font-weight: 500;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

button:hover {
  background: var(--mod-item-hover-bg, rgba(248, 250, 252, 0.98));
  border-color: #94a3b8;
  color: var(--ctrl-btn-hover-color, #2d3748);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

button.active {
  background: #4caf50;
  border-color: #4caf50;
  color: white;
}

button:active {
  transform: translateY(0) scale(0.98);
}

.toggle-btn {
  margin-top: 12px;
  background: #f59e0b;
  border-color: #f59e0b;
  color: #fff;
}

.toggle-btn:hover {
  background: #d97706;
  border-color: #d97706;
}

.edit-module-btn {
  margin-top: 12px;
  background: #3b82f6;
  border-color: #3b82f6;
  color: #fff;
}

.edit-module-btn:hover {
  background: #1d4ed8;
  border-color: #1d4ed8;
}

.delete-wire-port-btn {
  margin-top: 12px;
  background: #ef4444;
  border-color: #ef4444;
  color: #fff;
}

.delete-wire-port-btn:hover {
  background: #dc2626;
  border-color: #dc2626;
}

.delete-module-btn {
  margin-top: 12px;
  background: #ef4444;
  border-color: #ef4444;
  color: #fff;
}

.delete-module-btn:hover {
  background: #dc2626;
  border-color: #dc2626;
}

.label-btn {
  margin-top: 12px;
  background: #8b5cf6;
  border-color: #8b5cf6;
  color: #fff;
}

.label-btn:hover {
  background: #7c3aed;
  border-color: #7c3aed;
}

/* Label Modal */
.label-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.label-modal {
  background: var(--side-detail-bg, #fff);
  border: 2px solid var(--side-detail-border, #ccc);
  border-radius: 14px;
  padding: 24px 28px;
  min-width: 280px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.25);
  animation: labelModalIn 0.2s ease-out;
}

@keyframes labelModalIn {
  from { opacity: 0; transform: scale(0.92); }
  to { opacity: 1; transform: scale(1); }
}

.label-modal h3 {
  margin: 0 0 14px 0;
  font-size: 17px;
  font-weight: 600;
  color: var(--side-title-color, #444);
}

.label-input {
  width: 100%;
  padding: 10px 12px;
  font-size: 15px;
  border: 2px solid var(--side-detail-border, #ccc);
  border-radius: 8px;
  background: var(--side-bg, #fff);
  color: var(--side-text-color, #333);
  outline: none;
  transition: border-color 0.2s ease;
  box-sizing: border-box;
}

.label-input:focus {
  border-color: #8b5cf6;
}

.label-modal-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

.label-save-btn {
  flex: 1;
  background: #8b5cf6;
  border-color: #8b5cf6;
  color: #fff;
  padding: 8px 14px;
  font-size: 14px;
}

.label-save-btn:hover {
  background: #7c3aed;
  border-color: #7c3aed;
}

.label-cancel-btn {
  flex: 1;
  padding: 8px 14px;
  font-size: 14px;
}

.label-remove-btn {
  background: #ef4444;
  border-color: #ef4444;
  color: #fff;
  padding: 8px 14px;
  font-size: 14px;
}

.label-remove-btn:hover {
  background: #dc2626;
  border-color: #dc2626;
}

.module-details {
  background: var(--side-detail-bg);
  border: 2px solid var(--side-detail-border);
  border-radius: 10px;
  padding: 14px 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(2px);
}

.module-details h3 {
  font-size: 17px;
  font-weight: 600;
  color: var(--side-title-color);
  margin-bottom: 10px;
  border-bottom: 1px solid var(--side-detail-divider);
  padding-bottom: 6px;
}

.module-details p {
  font-size: 14px;
  color: var(--side-text-color);
  margin: 4px 0;
}

.sidebar-panel::-webkit-scrollbar {
  width: 6px;
}

.sidebar-panel::-webkit-scrollbar-thumb {
  background: rgba(153, 153, 153, 0.6);
  border-radius: 3px;
}

.sidebar-panel::-webkit-scrollbar-track {
  background: rgba(85, 85, 85, 0.3);
}


@media (max-width: 768px) {
  .sidebar-container {
    right: 8px;
  }
  
  .sidebar-panel {
    width: 240px;
    max-height: 60vh;
    padding: 40px 12px 12px 12px;
  }
  
  .close-btn {
    width: 24px;
    height: 24px;
    font-size: 18px;
  }
  
  button {
    padding: 8px 12px;
    font-size: 14px;
  }
}

@media (max-width: 480px) {
  .sidebar-panel {
    width: calc(100vw - 40px);
    right: 20px;
  }
  
  .sidebar-container {
    right: 4px;
  }
}
</style>