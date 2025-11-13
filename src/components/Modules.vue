<template>
  <div class="modules">
    <h2 class="modules-title">Modules</h2>
    <div class="modules-grid">
      <div
        v-for="(object, name) in moduleSvgs"
        :key="name"
        class="module-item"
        v-html="object.Graphic"
        draggable="true"
        @dragstart="onDragStart(name, $event)"
        :title="name"
      ></div>
    </div>
  </div>
</template>

<script>
import { TRUTHTABLE, registerModuleUpdateCallback } from "../sim.js";

export default {
  name: "Modules",
  data() {
    return { moduleSvgs: { ...TRUTHTABLE } };
  },
  mounted() {
    registerModuleUpdateCallback(() => this.refreshModules());
  },
  methods: {
    onDragStart(name, event) {
      event.dataTransfer.setData("moduleName", name);
      const target = event.target.cloneNode(true);
      target.style.position = "absolute";
      document.body.appendChild(target);
      event.dataTransfer.setDragImage(target, 40, 30);
      setTimeout(() => document.body.removeChild(target), 0);
    },
    refreshModules() {
      this.moduleSvgs = { ...TRUTHTABLE };
    }
  }
};
</script>

<style scoped>
.modules {
  position: relative;
  background: #f5f5f5;
  height: 86%;
  width: 99%;
  margin: 12px auto;
  border: 2px solid #bcbcbc;
  border-radius: 10px;
  box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.1);
  overflow-y: auto;
  overflow-x: hidden;
  padding: 10px 15px;
}

.modules-title {
  font-family: "Segoe UI", sans-serif;
  font-size: 16px;
  font-weight: bold;
  color: #444;
  margin: 0 0 8px 8px;
  letter-spacing: 0.5px;
}

.modules-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-start;
  align-content: flex-start;
}

.module-item {
  background: #e3e3e3;
  border: 2px solid #999;
  border-radius: 10px;
  width: 90px;
  height: 70px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  cursor: grab;
  user-select: none;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.08);
}

.module-item svg {
  width: 70%;
  height: auto;
  pointer-events: all;
}

.module-item:hover {
  transform: translateY(-3px) scale(1.03);
  box-shadow: 0 6px 10px rgba(0, 0, 0, 0.12);
  background: #f8f8f8;
  border-color: #888;
}

.module-item:active {
  transform: scale(0.98);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
}
</style>
