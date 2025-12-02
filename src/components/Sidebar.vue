<template>
  <div class="sidebar">
    <div class="button-group">
      <button @click="saveData">Export Data</button>
      <input 
        type="file" 
        ref="fileInput" 
        style="display: none" 
        @change="handleFileSelect"
      />
      <button @click="triggerFileInput">Import File</button>

      <!-- Simulation Control Buttons -->
      <div class="simulation-controls">
        <button 
          :class="{ active: !isRunning }"
          @click="pauseSimulation"
        >
          ⏸ Pause
        </button>
        <button 
          :class="{ active: isRunning }"
          @click="startSimulation"
        >
          ▶ Play
        </button>
        <button @click="stepSimulation">
          ⏭ Step
        </button>
      </div>

      <!-- Speed control - only visible when simulation is running -->
      <div v-if="isRunning" class="speed-control">
        <label>Speed: {{ speedLabels[currentSpeed] }}</label>
        <input 
          type="range" 
          min="0" 
          max="4" 
          step="1"
          v-model="currentSpeed" 
          @input="updateSpeed"
          class="speed-slider"
        />
        <div class="speed-labels">
          <span>Slowest</span>
          <span>Fastest</span>
        </div>
      </div>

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
  startSimulationLoop,
  stopSimulationLoop,
  stepSimulation,
  setSimulationSpeed,
  getSimulationState,
  createEditTab
} from '../sim.js';

export default {
  name: 'Sidebar',
  data() {
    return {
      selectedModule: null,
      selectedKey: null,
      currentSpeed: 2, // Default to medium speed (index 2)
      isRunning: false,
      speedLabels: ['Slowest', 'Slow', 'Medium', 'Fast', 'Fastest']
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
    // Set initial speed
    setSimulationSpeed(this.currentSpeed);
    // Check initial simulation state
    this.isRunning = getSimulationState();
  },
  methods: {
    displayModuleDetails(key) {
      const module = SYSTEM[key];
      this.selectedModule = module ? module : null;
      this.selectedKey = key;
      this.$forceUpdate();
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

    startSimulation() {
      startSimulationLoop();
      this.isRunning = true;
    },

    pauseSimulation() {
      stopSimulationLoop();
      this.isRunning = false;
    },

    stepSimulation() {
      // Automatically pause when stepping
      if (this.isRunning) {
        this.pauseSimulation();
      }
      stepSimulation();
      refreshCanvas();
    },

    updateSpeed() {
      setSimulationSpeed(this.currentSpeed);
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
/* --- Layout --- */
.sidebar {
  display: flex;
  flex-direction: column;
  background-color: #f5f5f5;
  height: 99%;
  width: 90%;
  border: 2px solid #d0d0d0;
  border-radius: 12px;
  margin: 10px;
  padding: 16px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

/* --- Button Group --- */
.button-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 20px;
}

/* --- Simulation Controls --- */
.simulation-controls {
  display: flex;
  gap: 8px;
}

.simulation-controls button {
  flex: 1;
}

/* --- Speed Control --- */
.speed-control {
  margin: 10px 0;
  transition: opacity 0.3s ease, max-height 0.3s ease;
}

.speed-control label {
  display: block;
  margin-bottom: 8px;
  font-weight: 500;
  color: #333;
}

.speed-slider {
  width: 100%;
  height: 6px;
  border-radius: 3px;
  background: #ddd;
  outline: none;
  margin-bottom: 5px;
}

.speed-slider::-webkit-slider-thumb {
  appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #4caf50;
  cursor: pointer;
}

.speed-slider::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #4caf50;
  cursor: pointer;
  border: none;
}

.speed-labels {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #666;
}

/* --- Buttons --- */
button {
  padding: 10px 15px;
  font-size: 15px;
  border: none;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  background-color: #e0e0e0;
  color: #333;
  font-weight: 500;
}

button:hover {
  background-color: #cfcfcf;
}

button.active {
  background-color: #4caf50;
  color: white;
}

button:active {
  transform: scale(0.98);
}

/* --- Toggle Button --- */
.toggle-btn {
  margin-top: 12px;
  background-color: #f5a623;
  color: #fff;
}

.toggle-btn:hover {
  background-color: #e69500;
}

/* --- Edit Module Button --- */
.edit-module-btn {
  margin-top: 12px;
  background-color: #007acc;
  color: #fff;
}

.edit-module-btn:hover {
  background-color: #005a9e;
}

/* --- Module Details --- */
.module-details {
  background-color: #ffffff;
  border: 1px solid #dcdcdc;
  border-radius: 10px;
  padding: 14px 16px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
}

.module-details h3 {
  font-size: 17px;
  font-weight: 600;
  color: #444;
  margin-bottom: 10px;
  border-bottom: 1px solid #e4e4e4;
  padding-bottom: 6px;
}

.module-details p {
  font-size: 14px;
  color: #555;
  margin: 4px 0;
}

/* --- No Selection Message --- */
.no-selection {
  margin-top: 20px;
  text-align: center;
  color: #888;
  font-style: italic;
}
</style>