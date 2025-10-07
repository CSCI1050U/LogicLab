<script>
import Canvas from './components/Canvas.vue';
import Modules from './components/Modules.vue';
import Sidebar from './components/Sidebar.vue';
import './style.css';


export default {
  components: { Canvas, Modules, Sidebar }
};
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

<style>
  #app {
    background-color: #353535;
    height: 96vh;
    width: 98vw;
    padding: 10px;
    z-index: 0; 
  }

  body {
    background-color: #353535;
    z-index: 0; 
  }

  .layout {
    display: flex;
    height: 100%;
    width: 100%;
    z-index: 0; 
  }

  .left-side {
    background-color: #656565;
    width: 85%;
    display: flex;
    flex-direction: column;
    z-index: 0; 
  }

  .right-side {
    background-color: #656565;
    display: flex;
    flex-direction: column;
    width: 15%;
  }
</style>