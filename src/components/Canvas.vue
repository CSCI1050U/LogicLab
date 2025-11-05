<template>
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
      <div v-html="getModuleGraphic(module)"></div>

      <div
        v-for="(port, index) in getInputPorts(module)"
        :key="'in-' + index"
        class="port input-port"
        @click.stop="handleInputClick(key, index)"
        :style="{
          left: port.x + 'px',
          top: port.y + 'px'
        }"
      >
        <div v-if="port.SVG" v-html="port.SVG"></div>
      </div>

      <div
        v-for="(port, index) in getOutputPorts(module)"
        :key="'out-' + index"
        class="port output-port"
        @click.stop="handleOutputClick(key, index)"
        :style="{
          left: port.x + 'px',
          top: port.y + 'px'
        }"
      >
        <div v-if="port.SVG" v-html="port.SVG"></div>
      </div>
    </div>
  </div>
</template>

<script>
import { SYSTEM, TRUTHTABLE, addModuleInstance, updateModulePosition, registerCanvasRefresh } from "../sim.js";

export default {
  name: "CanvasArea",
  data() {
    return {
      SYSTEM,
      TRUTHTABLE,
      activeKey: null,
      offset: { x: 0, y: 0 },
      selectedOutput: null
    };
  },
  mounted() {
    registerCanvasRefresh(() => {
      this.SYSTEM = SYSTEM;
      this.$forceUpdate();
    });
  },
  methods: {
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
      this.$forceUpdate();
    },
    stopMove() {
      this.activeKey = null;
      window.removeEventListener("pointermove", this.moveModule);
      window.removeEventListener("pointerup", this.stopMove);
    },
    moduleSelected(key, e) { 
        const module = this.SYSTEM[key]; 
        this.$emit("moduleSelected", key);
        //const module = this.SYSTEM[key]; 
        //if (module.Truth === "IN") { 
        //    module.State = module.State === 1 ? 0 : 1; 
        //    this.$forceUpdate(); 
        //} 
    },
    handleOutputClick(key, portIndex) {
      this.selectedOutput = { key, portIndex };
    },
    // handleInputClick created with help of GPT5
    handleInputClick(targetKey, portIndex) {
    if (!this.selectedOutput) return;
    const fromKey = this.selectedOutput.key;
    const fromPort = this.selectedOutput.portIndex;
    
    if (fromKey === targetKey) return; 

    const fromGate = this.SYSTEM[fromKey];
    const toGate = this.SYSTEM[targetKey];

    // Store connection with port information
    if (!fromGate.Outputs) fromGate.Outputs = [];
    fromGate.Outputs.push({ key: targetKey, port: portIndex, fromPort: fromPort });
    
    if (!toGate.Inputs) toGate.Inputs = [];
    toGate.Inputs.push({ key: fromKey, port: fromPort, toPort: portIndex });

    this.selectedOutput = null;
    this.$forceUpdate();
    },

    getInputPorts(module) {
      const ports = this.TRUTHTABLE[module.Truth]?.INPUT_PORTS;
      return ports || [];
    },
    getOutputPorts(module) {
      const ports = this.TRUTHTABLE[module.Truth]?.OUTPUT_PORTS;
      return ports || [];
    },

    // getAllConnections created with help of GPT5
    getAllConnections() {
    const lines = [];
    for (const [key, gate] of Object.entries(this.SYSTEM)) {
        if (!gate.Outputs) continue;
        for (const connection of gate.Outputs) {
        const targetKey = typeof connection === 'string' ? connection : connection.key;
        const target = this.SYSTEM[targetKey];
        if (!target) continue;

        const outPortIndex = typeof connection === 'string' ? 0 : (connection.fromPort || 0);
        const inPortIndex = typeof connection === 'string' ? 0 : (connection.port || 0);

        const outPort = this.getOutputPorts(gate)[outPortIndex];
        const inPort = this.getInputPorts(target)[inPortIndex];

        if (!outPort || !inPort) continue;

        const x1 = gate.Position.x + outPort.x;
        const y1 = gate.Position.y + outPort.y;
        const x2 = target.Position.x + inPort.x;
        const y2 = target.Position.y + inPort.y;

        const color = gate.State === 1 ? "#4caf50" : "#555";

        lines.push({ x1, y1, x2, y2, color });
        }
    }
    return lines;
    },

    // this function will change the module colours based on state. Eventually error states will effect the colour of all modules
    getModuleGraphic(module) {
      let svg = this.TRUTHTABLE[module.Truth]?.Graphic || "";
      if (module.Truth === "IN") {
        const fillColor = module.State === 1 ? "#4caf50" : "#9e9e9e";
        
        svg = `
          <svg viewBox="-10 -8 100 60" xmlns="http://www.w3.org/2000/svg">
            <path d="M18 10 H58 L78 30 L58 50 H18 Z" fill="${fillColor}" stroke="#686868ff" stroke-width="2"/>
          </svg>
        `;
      }
      if (module.Truth === "OUT") {
        const fillColor = module.State === 1 ? "#4caf50" : "#9e9e9e";
        svg = `
          <svg viewBox="0 -8 100 60" xmlns="http://www.w3.org/2000/svg">
             <path d="M78 10 H38 L18 30 L38 50 H78 Z" fill="${fillColor}" stroke="#686868ff" stroke-width="2"/>
          </svg>
        `;
      }
      return svg;
    }
  }
};
</script>

<style scoped>
.canvas {
    position: relative;
    width: 99%;
    height: 96%;
    border: 2px dashed #aaa;
    background: #fafafa;
    overflow: hidden;
    margin: 10px;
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
    cursor: move;
    width: 100px;
    height: 60px;
    user-select: none;
}

.port {
  position: absolute;
  width: 10px;
  height: 10px;
  background: #535353;
  opacity: 0.7;
  border-radius: 50%;
  cursor: pointer;
}
</style>