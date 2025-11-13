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
      <button @click="simulateButtonClicked">Simulate</button>
      <button @click="createModule">Create Module</button>
    </div>

    <div v-if="selectedModule" class="module-details">
      <h3>Module Details</h3>
      <p><strong>Type:</strong> {{ selectedModule.Truth }}</p>
      <p><strong>State:</strong> {{ selectedModule.State }}</p>

      <button
        v-if="selectedModule.Truth === 'IN'"
        @click="toggleInputState"
        class="toggle-btn"
      >
        Toggle Input
      </button>
    </div>

    <div v-else class="no-selection">
      <p>No module selected.</p>
    </div>
  </div>
</template>

<script>
import { SYSTEM, exportData, importData, simulate, createModule, refreshCanvas, updateCurrentNodes } from '../sim.js';

export default {
  name: 'Sidebar',
  data() {
    return {
      selectedModule: null,
      selectedKey: null,
    };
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

    simulateButtonClicked() {
      simulate();
      refreshCanvas();
    },

    createModule() {
      createModule("Module");
      refreshCanvas();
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
