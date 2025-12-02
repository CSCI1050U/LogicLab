<script>
import Canvas from './components/Canvas.vue';
import Modules from './components/Modules.vue';
import Sidebar from './components/Sidebar.vue';
import Control from './components/Control.vue';
import './style.css';

export default {
  components: { Canvas, Modules, Sidebar, Control },
  methods: {
    displayModuleDetails(key) {
      this.$refs.sidebar.displayModuleDetails(key);
    },
  },
};
</script>

<template>
  <div class="layout">
    <div class="canvas-section">
      <Canvas @moduleSelected="displayModuleDetails" />
      <Control />
      <Modules />
      <Sidebar ref="sidebar" />
    </div>
  </div>
</template>

<style>
html, body, #app {
  height: 100%;
  width: 100%;
  margin: 0;
  padding: 0;
  background-color: #353535;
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
  background: #666;
}
</style>
