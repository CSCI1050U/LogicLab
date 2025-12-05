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
    <div class="canvas" ref="canvas" @dragover.prevent @drop="handleDrop" 
         :style="{
           '--grid-size': gridSize + 'px',
           '--grid-offset-x': gridOffsetX + 'px', 
           '--grid-offset-y': gridOffsetY + 'px'
         }">
      
      <svg class="wires-layer" width="100%" height="100%">
        <line
          v-for="(line, i) in getAllConnections()"
          :key="i"
          :x1="line.x1"
          :y1="line.y1"
          :x2="line.x2"
          :y2="line.y2"
          :stroke="line.color"
          stroke-width="2"
        />
      </svg>

      <div
        v-for="(module, key) in SYSTEM"
        :key="key"
        class="module"
        :style="getModuleStyle(module)"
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
  markEditTabAsModified,
  CANVAS_VIEW,
  worldToScreen,
  screenToWorld
} from "../sim.js";

export default {
  name: "CanvasArea",
  data() {
    return {
      SYSTEM,
      TRUTHTABLE,
      CANVAS_VIEW,
      zoom: CANVAS_VIEW.zoom,
      panX: CANVAS_VIEW.panX,
      panY: CANVAS_VIEW.panY,
      activeKey: null,
      offset: { x: 0, y: 0 },
      selectedOutput: null,
      isOverTrash: false,
      tabs: [],
      renamingTab: null,
      newTabName: ""
    };
  },
  computed: {
    currentZoom() {
      return this.zoom;
    },
    canvasSize() {
      return {
        width: Math.max(window.innerWidth || 1200, 2000),
        height: Math.max(window.innerHeight || 800, 2000)
      };
    },
    gridSize() {
      return 25 * this.zoom;
    },
    gridOffsetX() {
      return (this.panX * this.zoom) % this.gridSize;
    },
    gridOffsetY() {
      return (this.panY * this.zoom) % this.gridSize;
    },

  },
  mounted() {
    this.updateCanvasView();
    
    registerCanvasRefresh(() => {
      this.SYSTEM = SYSTEM;
      this.CANVAS_VIEW = CANVAS_VIEW;
      this.updateCanvasView();
      this.$forceUpdate();
    });

    registerTabUpdateCallback(() => {
      this.tabs = getAllTabs();
      this.$forceUpdate();
    });

    this.tabs = getAllTabs();
    
    window.addEventListener('keydown', this.handleKeydown);
  },
  
  beforeUnmount() {
    window.removeEventListener('keydown', this.handleKeydown);
  },
  methods: {
    updateCanvasView() {
      this.zoom = CANVAS_VIEW.zoom;
      this.panX = CANVAS_VIEW.panX;
      this.panY = CANVAS_VIEW.panY;
    },
    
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
        console.log('Module saved successfully');
      }
    },

    handleKeydown(e) {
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
      
      const screenX = e.clientX - rect.left - 32;
      const screenY = e.clientY - rect.top - 32;
      
      const worldX = (screenX / this.CANVAS_VIEW.zoom) - this.CANVAS_VIEW.panX;
      const worldY = (screenY / this.CANVAS_VIEW.zoom) - this.CANVAS_VIEW.panY;
      
      addModuleInstance(moduleName, worldX, worldY);
      this.$forceUpdate();
    },

    startMove(key, e) {
      e.preventDefault();
      const rect = this.$refs.canvas.getBoundingClientRect();
      const module = this.SYSTEM[key];
      this.activeKey = key;
      
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      
      const worldX = (screenX / this.CANVAS_VIEW.zoom) - this.CANVAS_VIEW.panX;
      const worldY = (screenY / this.CANVAS_VIEW.zoom) - this.CANVAS_VIEW.panY;
      
      this.offset.x = worldX - module.Position.x;
      this.offset.y = worldY - module.Position.y;
      
      window.addEventListener("pointermove", this.moveModule);
      window.addEventListener("pointerup", this.stopMove);
    },

    moveModule(e) {
      if (!this.activeKey) return;
      const rect = this.$refs.canvas.getBoundingClientRect();
      
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      
      const worldX = (screenX / this.CANVAS_VIEW.zoom) - this.CANVAS_VIEW.panX;
      const worldY = (screenY / this.CANVAS_VIEW.zoom) - this.CANVAS_VIEW.panY;
      
      const x = worldX - this.offset.x;
      const y = worldY - this.offset.y;
      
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

    checkIfOverTrash(worldX, worldY) {
      const trashRect = this.$refs.trashZone.getBoundingClientRect();
      const canvasRect = this.$refs.canvas.getBoundingClientRect();
      
      const screenX = (worldX + this.CANVAS_VIEW.panX) * this.CANVAS_VIEW.zoom;
      const screenY = (worldY + this.CANVAS_VIEW.panY) * this.CANVAS_VIEW.zoom;
      
      const absX = canvasRect.left + screenX;
      const absY = canvasRect.top + screenY;
      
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

    getModuleStyle(module) {
      const screenX = (module.Position.x + this.CANVAS_VIEW.panX) * this.CANVAS_VIEW.zoom;
      const screenY = (module.Position.y + this.CANVAS_VIEW.panY) * this.CANVAS_VIEW.zoom;
      
      return {
        left: screenX + 'px',
        top: screenY + 'px',
        transform: `scale(${this.CANVAS_VIEW.zoom})`,
        transformOrigin: '0 0'
      };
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

          const gateScreenX = (gate.Position.x + this.CANVAS_VIEW.panX) * this.CANVAS_VIEW.zoom;
          const gateScreenY = (gate.Position.y + this.CANVAS_VIEW.panY) * this.CANVAS_VIEW.zoom;
          const targetScreenX = (target.Position.x + this.CANVAS_VIEW.panX) * this.CANVAS_VIEW.zoom;
          const targetScreenY = (target.Position.y + this.CANVAS_VIEW.panY) * this.CANVAS_VIEW.zoom;
          
          const x1 = gateScreenX + (outPort.x + 5) * this.CANVAS_VIEW.zoom;
          const y1 = gateScreenY + (outPort.y + 5) * this.CANVAS_VIEW.zoom;
          const x2 = targetScreenX + (inPort.x + 5) * this.CANVAS_VIEW.zoom;
          const y2 = targetScreenY + (inPort.y + 5) * this.CANVAS_VIEW.zoom;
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
      if (module.Truth === "CLOCK") {
        const fillColor = module.State === 1 ? "#4caf50" : "#e6e6e6";
        const strokeColor = "#777777";
        svg = `
          <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
            <circle cx="50" cy="25" r="22" fill="${fillColor}" stroke="${strokeColor}" stroke-width="2"/>
            <path d="M32 25 Q38 15, 44 25 T56 25 T68 25" stroke="${strokeColor}" stroke-width="2" fill="none"/>
          </svg>
        `;
      }
      return svg;
    }
  }
};
</script>

<!-- Github Copilot used to help create some css -->
<style scoped>
.canvas-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.tab-bar {
  display: flex;
  background: #2d2d2d;
  border-bottom: 1px solid #444;
  padding: 0 8px;
  gap: 2px;
  min-height: 36px;
  align-items: center;
}

.tab {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #3a3a3a;
  border: none;
  border-radius: 4px 4px 0 0;
  padding: 8px 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  max-width: 180px;
  min-width: 60px;
  color: #cccccc;
  font-size: 13px;
}

.tab:hover {
  background: #4a4a4a;
  color: #ffffff;
}

.tab.active {
  background: #fdfdfd;
  color: #333333;
  font-weight: 500;
}

.tab.edit-tab {
  background: #1e1e1e;
  color: #ffffff;
  border-left: 3px solid #007acc;
}

.tab.edit-tab:hover {
  background: #2d2d2d;
}

.tab.edit-tab.active {
  background: #1e1e1e;
  color: #ffffff;
  border-left: 3px solid #4fc3f7;
}

.tab-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
}

.tab-rename-input {
  background: #1e1e1e;
  border: 1px solid #007acc;
  border-radius: 3px;
  padding: 2px 4px;
  font-size: 13px;
  min-width: 60px;
  max-width: 120px;
  color: #ffffff;
}

.tab-close {
  background: none;
  border: none;
  color: #999;
  font-size: 14px;
  font-weight: bold;
  cursor: pointer;
  padding: 0;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  transition: all 0.2s ease;
  opacity: 0.7;
}

.tab-close:hover {
  background: #ff4757;
  color: white;
  opacity: 1;
}

.tab-save {
  background: none;
  border: none;
  color: #4caf50;
  font-size: 12px;
  cursor: pointer;
  padding: 0;
  width: 18px;
  height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  transition: all 0.2s ease;
  opacity: 0.8;
}

.tab-save:hover {
  background: #4caf50;
  color: white;
  opacity: 1;
}

.unsaved-indicator {
  color: #ffa726;
  font-weight: bold;
  margin-left: 4px;
}

.new-tab-button {
  background: #444444;
  border: none;
  border-radius: 4px;
  padding: 6px 10px;
  cursor: pointer;
  font-size: 14px;
  font-weight: bold;
  color: #cccccc;
  transition: all 0.2s ease;
  min-width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-left: 4px;
}

.new-tab-button:hover {
  background: #007acc;
  color: white;
}

.canvas {
  position: relative;
  flex: 1;
  margin: 0;
  border-radius: 0;
  overflow: hidden;
  background-color: #fdfdfd;
  background-image: 
    linear-gradient(to right, #e0e0e0 1px, transparent 1px),
    linear-gradient(to bottom, #e0e0e0 1px, transparent 1px);
  background-size: var(--grid-size, 25px) var(--grid-size, 25px);
  background-position: var(--grid-offset-x, 0px) var(--grid-offset-y, 0px);
}

.wires-layer {
  position: absolute;
  top: 0;
  left: 0;
  pointer-events: none;
  z-index: 1;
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
  z-index: 10;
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
  left: 3%;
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