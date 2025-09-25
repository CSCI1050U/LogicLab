<script setup>
  import Sidebar from './components/Sidebar.vue'
  import Canvas from './components/Canvas.vue'
  import Modules from './components/Modules.vue'
  import './style.css'
</script>

<template>
    <div class="layout">
      <div class="left-side">
          <Canvas />
          <Modules />
      </div>
      <div class="right-side">
        <Sidebar />
      </div>     
    </div>
</template>