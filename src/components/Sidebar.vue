<template>
  <div class="sidebar-container" :class="{ collapsed: isCollapsed }">
    <!-- Toggle Tab -->
    <div class="toggle-tab" @click="toggleCollapse">
      <span class="tab-text">{{ isCollapsed ? 'Tools ◀' : 'Tools ▶' }}</span>
    </div>
    
    <!-- Sidebar Panel -->
    <div class="sidebar-panel" v-show="!isCollapsed">
      <div class="button-group">
        <button @click="saveData">Export Data</button>
        <input 
          type="file" 
          ref="fileInput" 
          style="display: none" 
          @change="handleFileSelect"
        />
        <button @click="triggerFileInput">Import File</button>
        <button @click="promptCreateModule">Create Module</button>
      </div>

      <div v-if="selectedModule" class="module-details">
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
      </div>

      <div v-else class="no-selection">
        <p>No module selected.</p>
      </div>
    </div>
  </div>
</template>

<script>
import { 
  SYSTEM, 
  TRUTHTABLE,
  exportData, 
  importData, 
  createModule, 
  refreshCanvas, 
  updateCurrentNodes,
  createEditTab,
  setSelectedModule
} from '../sim.js';

export default {
  name: 'Sidebar',
  data() {
    return {
      selectedModule: null,
      selectedKey: null,
      isCollapsed: false
    };
  },
  computed: {
    isCreatedModule() {
      if (!this.selectedModule || !this.selectedKey) return false;
      const truthType = this.selectedModule.Truth;
      return TRUTHTABLE[truthType] && TRUTHTABLE[truthType].Subsystem;
    }
  },

  mounted() {
    // No need for complex callback system
  },

  methods: {
    toggleCollapse() {
      this.isCollapsed = !this.isCollapsed;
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

    saveData() {
      exportData();
    },

    handleFileSelect(event) {
      const file = event.target.files[0];
      if (file) importData(file);
    },

    triggerFileInput() {
      this.$refs.fileInput.click();
      refreshCanvas();
    },



    promptCreateModule() {
      const moduleName = prompt("Enter module name:", "Module");
      if (moduleName && moduleName.trim() !== "") {
        createModule(moduleName.trim());
        refreshCanvas();
      }
    },

    editModule() {
      if (this.selectedModule && this.selectedKey) {
        const truthType = this.selectedModule.Truth;
        createEditTab(truthType);
      }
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
  transition: all 0.3s ease;
}

.sidebar-container.collapsed {
  right: 0;
}


.toggle-tab {
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(2px);
  border: 2px solid rgba(226, 232, 240, 0.9);
  border-right: none;
  border-radius: 16px 0 0 16px;
  padding: 12px 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  box-shadow: -4px 0 12px rgba(0, 0, 0, 0.08);
  position: absolute;
  left: -42px;
  top: 50%;
  transform: translateY(-50%);
  writing-mode: vertical-rl;
  text-orientation: mixed;
}

.toggle-tab:hover {
  background: rgba(255, 255, 255, 0.9);
  transform: translateY(-50%) translateX(-2px);
  box-shadow: -6px 0 16px rgba(0, 0, 0, 0.12);
}

.tab-text {
  font-family: "Segoe UI", sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: #333;
  user-select: none;
  white-space: nowrap;
}

.sidebar-panel {
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(2px);
  border: 2px solid rgba(226, 232, 240, 0.9);
  border-radius: 16px;
  box-shadow: -8px 0 32px rgba(0, 0, 0, 0.12);
  animation: slideLeft 0.3s ease-out;
  width: 200px;
  max-height: 70vh;
  overflow-y: auto;
  padding: 12px;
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

.button-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 20px;
}

button {
  padding: 10px 15px;
  font-size: 15px;
  border: 2px solid rgba(226, 232, 240, 0.8);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  background: rgba(255, 255, 255, 0.9);
  color: #4a5568;
  font-weight: 500;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

button:hover {
  background: rgba(248, 250, 252, 0.98);
  border-color: #94a3b8;
  color: #2d3748;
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

.module-details {
  background: rgba(255, 255, 255, 0.9);
  border: 2px solid rgba(203, 213, 224, 0.8);
  border-radius: 10px;
  padding: 14px 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(2px);
}

.module-details h3 {
  font-size: 17px;
  font-weight: 600;
  color: #444;
  margin-bottom: 10px;
  border-bottom: 1px solid rgba(228, 228, 228, 0.8);
  padding-bottom: 6px;
}

.module-details p {
  font-size: 14px;
  color: #555;
  margin: 4px 0;
}


.no-selection {
  margin-top: 20px;
  text-align: center;
  color: #64748b;
  font-style: italic;
  background: rgba(255, 255, 255, 0.85);
  border: 2px solid rgba(203, 213, 224, 0.6);
  border-radius: 8px;
  padding: 16px;
  backdrop-filter: blur(12px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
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
    padding: 12px;
  }
  
  .toggle-tab {
    padding: 10px 6px;
  }
  
  .tab-text {
    font-size: 12px;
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