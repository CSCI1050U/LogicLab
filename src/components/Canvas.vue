<template>
  <div class="canvas-container">
    <!-- Tab Bar -->
    <div class="tab-bar">
      <div
        v-for="tab in tabs"
        :key="tab.id"
        class="tab"
        :class="{ active: tab.isActive, 'edit-tab': tab.isEditTab }"
        @click="switchToTab(tab.id)"
        @dblclick="startRenaming(tab.id)"
      >
        <input
          v-if="renamingTab === tab.id"
          v-model="newTabName"
          @blur="finishRenaming"
          @keyup.enter="finishRenaming"
          @keyup.esc="cancelRenaming"
          class="tab-rename-input"
          ref="renameInput"
        />
        <span v-else class="tab-name">{{ tab.name }}<span v-if="tab.hasUnsavedChanges" class="unsaved-indicator">•</span></span>
        <button
          v-if="tab.isEditTab"
          @click.stop="saveEdit"
          class="tab-save"
          title="Save changes"
        >
          💾
        </button>
        <button
          v-if="tabs.length > 1"
          @click.stop="closeTab(tab.id)"
          class="tab-close"
        >
          ×
        </button>
      </div>
      <button @click="createNewTab" class="new-tab-button" title="Create new tab">
        +
      </button>
    </div>

    <!-- Canvas Area -->
    <div class="canvas" ref="canvas" @dragover.prevent @drop="handleDrop">
      <svg class="wires-layer" width="100%" height="100%">
        <line
          v-for="(line, i) in getAllConnections()"
          :key="i"
          :x1="line.x1 + 5"
          :y1="line.y1 + 5"
          :x2="line.x2 + 5"
          :y2="line.y2 + 5"
          :stroke="line.color"
          stroke-width="2"
        />
      </svg>

      <div
        v-for="(module, key) in SYSTEM"
        :key="key"
        class="module"
        :style="{ left: module.Position.x + 'px', top: module.Position.y + 'px' }"
        @pointerdown="startMove(key, $event)"
        @click="moduleSelected(key, $event)"
      >
        <div class="module-body" v-html="getModuleGraphic(module)"></div>

        <div
          v-for="(port, index) in getInputPorts(module)"
          :key="'in-' + index"
          class="port input-port"
          @click.stop="handleInputClick(key, index)"
          :style="{ left: port.x + 'px', top: port.y + 'px' }"
        ></div>

        <div
          v-for="(port, index) in getOutputPorts(module)"
          :key="'out-' + index"
          class="port output-port"
          @click.stop="handleOutputClick(key, index)"
          :style="{ left: port.x + 'px', top: port.y + 'px' }"
        ></div>
      </div>

      <div class="trash-zone" ref="trashZone">
        🗑️
      </div>
    </div>
  </div>
</template>

<script>
import { 
  SYSTEM, 
  TRUTHTABLE, 
  addModuleInstance, 
  updateModulePosition, 
  registerCanvasRefresh, 
  deleteModuleAndConnections,
  getAllTabs,
  createTab,
  switchTab,
  deleteTab,
  renameTab,
  registerTabUpdateCallback,
  saveEditTab,
  markEditTabAsModified
} from "../sim.js";

export default {
  name: "CanvasArea",
  data() {
    return {
      SYSTEM,
      TRUTHTABLE,
      activeKey: null,
      offset: { x: 0, y: 0 },
      selectedOutput: null,
      isOverTrash: false,
      tabs: [],
      renamingTab: null,
      newTabName: ""
    };
  },
  mounted() {
    registerCanvasRefresh(() => {
      this.SYSTEM = SYSTEM;
      this.$forceUpdate();
    });

    registerTabUpdateCallback(() => {
      this.tabs = getAllTabs();
      this.$forceUpdate();
    });

    this.tabs = getAllTabs();
    
    // Add keyboard shortcut for saving edit tabs
    window.addEventListener('keydown', this.handleKeydown);
  },
  
  beforeUnmount() {
    window.removeEventListener('keydown', this.handleKeydown);
  },
  methods: {
    createNewTab() {
      createTab();
    },

    switchToTab(tabId) {
      switchTab(tabId);
    },

    closeTab(tabId) {
      deleteTab(tabId);
    },

    startRenaming(tabId) {
      const tab = this.tabs.find(t => t.id === tabId);
      if (tab) {
        this.renamingTab = tabId;
        this.newTabName = tab.name;
        this.$nextTick(() => {
          if (this.$refs.renameInput && this.$refs.renameInput[0]) {
            this.$refs.renameInput[0].focus();
            this.$refs.renameInput[0].select();
          }
        });
      }
    },

    finishRenaming() {
      if (this.renamingTab && this.newTabName.trim()) {
        renameTab(this.renamingTab, this.newTabName.trim());
      }
      this.renamingTab = null;
      this.newTabName = "";
    },

    cancelRenaming() {
      this.renamingTab = null;
      this.newTabName = "";
    },

    saveEdit() {
      const success = saveEditTab();
      if (success) {
        // You could show a success notification here
        console.log('Module saved successfully');
      }
    },

    handleKeydown(e) {
      // Ctrl+S to save edit tabs
      if (e.ctrlKey && e.key === 's') {
        const currentTab = this.tabs.find(tab => tab.isActive);
        if (currentTab && currentTab.isEditTab) {
          e.preventDefault();
          this.saveEdit();
        }
      }
    },

    handleDrop(e) {
      const moduleName = e.dataTransfer.getData("moduleName");
      if (!moduleName) return;
      const rect = this.$refs.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      addModuleInstance(moduleName, x, y);
      this.$forceUpdate();
    },

    startMove(key, e) {
      e.preventDefault();
      const rect = this.$refs.canvas.getBoundingClientRect();
      const module = this.SYSTEM[key];
      this.activeKey = key;
      this.offset.x = e.clientX - rect.left - module.Position.x;
      this.offset.y = e.clientY - rect.top - module.Position.y;
      window.addEventListener("pointermove", this.moveModule);
      window.addEventListener("pointerup", this.stopMove);
    },

    moveModule(e) {
      if (!this.activeKey) return;
      const rect = this.$refs.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left - this.offset.x;
      const y = e.clientY - rect.top - this.offset.y;
      updateModulePosition(this.activeKey, x, y);
      this.checkIfOverTrash(x, y);
      this.$forceUpdate();
    },

    stopMove() {
      if (this.isOverTrash && this.activeKey) {
        this.deleteModule(this.activeKey);
      }
      this.isOverTrash = false;
      this.activeKey = null;
      window.removeEventListener("pointermove", this.moveModule);
      window.removeEventListener("pointerup", this.stopMove);
      this.$forceUpdate();
    },

    checkIfOverTrash(x, y) {
      const trashRect = this.$refs.trashZone.getBoundingClientRect();
      const canvasRect = this.$refs.canvas.getBoundingClientRect();
      const absX = canvasRect.left + x;
      const absY = canvasRect.top + y;
      this.isOverTrash =
        absX + 50 > trashRect.left &&
        absX + 50 < trashRect.right &&
        absY + 50 > trashRect.top &&
        absY + 50 < trashRect.bottom;

      this.$refs.trashZone.style.backgroundColor = this.isOverTrash
        ? "#ff6666"
        : "#f8f8f8";
    },

    deleteModule(key) {
      deleteModuleAndConnections(key);
      this.$forceUpdate();
    },

    moduleSelected(key, e) {
      this.$emit("moduleSelected", key);
    },

    handleOutputClick(key, portIndex) {
      this.selectedOutput = { key, portIndex };
    },

    handleInputClick(targetKey, portIndex) {
      if (!this.selectedOutput) return;
      const fromKey = this.selectedOutput.key;
      const fromPort = this.selectedOutput.portIndex;
      if (fromKey === targetKey) return;

      const fromGate = this.SYSTEM[fromKey];
      const toGate = this.SYSTEM[targetKey];

      if (!fromGate.Outputs) fromGate.Outputs = [];
      fromGate.Outputs.push({ key: targetKey, port: portIndex, fromPort });

      if (!toGate.Inputs) toGate.Inputs = [];
      toGate.Inputs.push({ key: fromKey, port: fromPort, toPort: portIndex });

      this.selectedOutput = null;
      markEditTabAsModified();
      this.$forceUpdate();
    },

    getInputPorts(module) {
      return this.TRUTHTABLE[module.Truth]?.INPUT_PORTS || [];
    },

    getOutputPorts(module) {
      return this.TRUTHTABLE[module.Truth]?.OUTPUT_PORTS || [];
    },

    getAllConnections() {
      const lines = [];
      for (const [key, gate] of Object.entries(this.SYSTEM)) {
        if (!gate.Outputs) continue;
        for (const connection of gate.Outputs) {
          const targetKey = typeof connection === "string" ? connection : connection.key;
          const target = this.SYSTEM[targetKey];
          if (!target) continue;

          const outPortIndex = typeof connection === "string" ? 0 : (connection.fromPort || 0);
          const inPortIndex = typeof connection === "string" ? 0 : (connection.port || 0);

          const outPort = this.getOutputPorts(gate)[outPortIndex];
          const inPort = this.getInputPorts(target)[inPortIndex];
          if (!outPort || !inPort) continue;

          const x1 = gate.Position.x + outPort.x;
          const y1 = gate.Position.y + outPort.y;
          const x2 = target.Position.x + inPort.x;
          const y2 = target.Position.y + inPort.y;
          const color = gate.State === 1 ? "#4caf50" : "#777";
          lines.push({ x1, y1, x2, y2, color });
        }
      }
      return lines;
    },

    getModuleGraphic(module) {
      let svg = this.TRUTHTABLE[module.Truth]?.Graphic || "";
      if (module.Truth === "IN") {
        const fillColor = module.State === 1 ? "#4caf50" : "#e6e6e6";
        svg = `
          <svg viewBox="-10 -8 100 60" xmlns="http://www.w3.org/2000/svg">
            <path d="M18 10 H58 L78 30 L58 50 H18 Z" fill="${fillColor}" stroke="#5c5c5c" stroke-width="2"/>
          </svg>
        `;
      }
      if (module.Truth === "OUT") {
        const fillColor = module.State === 1 ? "#4caf50" : "#e6e6e6";
        svg = `
          <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
             <path d="M78 10 H38 L18 30 L38 50 H78 Z" fill="${fillColor}" stroke="#5c5c5c" stroke-width="2"/>
          </svg>
        `;
      }
      return svg;
    }
  }
};
</script>

<style scoped>
.canvas-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.tab-bar {
  display: flex;
  background: #f5f5f5;
  border-bottom: 2px solid #cfcfcf;
  padding: 4px 8px;
  gap: 2px;
  min-height: 40px;
  align-items: center;
}

.tab {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #e0e0e0;
  border: 1px solid #ccc;
  border-radius: 6px 6px 0 0;
  padding: 6px 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  max-width: 180px;
  min-width: 60px;
}

.tab:hover {
  background: #d5d5d5;
}

.tab.active {
  background: #ffffff;
  border-bottom-color: #ffffff;
  font-weight: 500;
}

.tab.edit-tab {
  background: #3a3a3a;
  color: #ffffff;
  border-color: #555;
}

.tab.edit-tab:hover {
  background: #4a4a4a;
}

.tab.edit-tab.active {
  background: #2d2d2d;
  border-bottom-color: #2d2d2d;
}

.tab-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
}

.tab-rename-input {
  background: transparent;
  border: 1px solid #007acc;
  border-radius: 3px;
  padding: 2px 4px;
  font-size: 14px;
  min-width: 60px;
  max-width: 120px;
}

.tab-close {
  background: none;
  border: none;
  color: #666;
  font-size: 16px;
  font-weight: bold;
  cursor: pointer;
  padding: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: all 0.2s ease;
}

.tab-close:hover {
  background: #ff6666;
  color: white;
}

.tab-save {
  background: none;
  border: none;
  color: #4caf50;
  font-size: 14px;
  cursor: pointer;
  padding: 0;
  width: 20px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  transition: all 0.2s ease;
}

.tab-save:hover {
  background: #4caf50;
  color: white;
}

.unsaved-indicator {
  color: #ff9800;
  font-weight: bold;
  margin-left: 4px;
}

.new-tab-button {
  background: #f0f0f0;
  border: 1px solid #ccc;
  border-radius: 6px;
  padding: 6px 12px;
  cursor: pointer;
  font-size: 16px;
  font-weight: bold;
  color: #666;
  transition: all 0.2s ease;
  min-width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.new-tab-button:hover {
  background: #007acc;
  color: white;
  border-color: #007acc;
}

.canvas {
  position: relative;
  flex: 1;
  margin: 10px;
  border-radius: 12px;
  overflow: hidden;
  background-color: #fdfdfd;
  border: 2px solid #cfcfcf;
  box-shadow: inset 0 0 8px rgba(0, 0, 0, 0.05);
  background-image:
    linear-gradient(to right, #e0e0e0 1px, transparent 1px),
    linear-gradient(to bottom, #e0e0e0 1px, transparent 1px);
  background-size: 25px 25px;
}

.wires-layer {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 0;
}

.module {
  position: absolute;
  width: 100px;
  height: 60px;
  cursor: move;
  user-select: none;
  transition: transform 0.1s ease, box-shadow 0.2s ease;
  z-index: 5;
}

.module-body {
  width: 100%;
  height: 100%;
}

.port {
  position: absolute;
  width: 10px;
  height: 10px;
  background: #777;
  border-radius: 50%;
  border: 1px solid #555;
  cursor: pointer;
  transition: all 0.15s ease;
  z-index: 10;
}

.port:hover {
  background: #4caf50;
  transform: scale(1.3);
}

.input-port {
  left: -6px;
}

.output-port {
  right: -6px;
}

.trash-zone {
  position: absolute;
  bottom: 8px;
  left: 94%;
  transform: translateX(-50%);
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: #f8f8f8;
  border: 2px dashed #ccc;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
  opacity: 0.85;
  transition: background-color 0.2s ease, transform 0.2s ease;
  z-index: 20;
}

.trash-zone:hover {
  transform: translateX(-50%) scale(1.1);
}
</style>