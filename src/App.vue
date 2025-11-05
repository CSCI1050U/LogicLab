<script>
import Canvas from './components/Canvas.vue';
import Modules from './components/Modules.vue';
import Sidebar from './components/Sidebar.vue';
import './style.css';
import { ref, onMounted, onBeforeUnmount } from 'vue';

export default {
  components: { Canvas, Modules, Sidebar },
  setup() {
    const leftWidth = ref(88);
    const topHeight = ref(79);

    const resizing = ref(null);

    const startResize = (type) => {
      resizing.value = type;
      document.body.style.cursor = type === 'vertical' ? 'col-resize' : 'row-resize';
    };

    const stopResize = () => {
      resizing.value = null;
      document.body.style.cursor = 'default';
    };

    // handleResize function created with help from GPT-5
    const handleResize = (e) => {
      if (!resizing.value) return;

      if (resizing.value === 'vertical') {
        const newLeftWidth = (e.clientX / window.innerWidth) * 100;
        if (newLeftWidth > 10 && newLeftWidth < 90) {
          leftWidth.value = newLeftWidth;
        }
      } else if (resizing.value === 'horizontal') {
        const leftContainer = document.querySelector('.left-side');
        const newTopHeight = (e.clientY / leftContainer.clientHeight) * 100;
        if (newTopHeight > 10 && newTopHeight < 90) {
          topHeight.value = newTopHeight;
        }
      }
    };

    onMounted(() => {
      window.addEventListener('mousemove', handleResize);
      window.addEventListener('mouseup', stopResize);
    });

    onBeforeUnmount(() => {
      window.removeEventListener('mousemove', handleResize);
      window.removeEventListener('mouseup', stopResize);
    });   

    return { leftWidth, topHeight, startResize };
  },
  methods: {
    displayModuleDetails(key) {
      this.$refs.sidebar.displayModuleDetails(key);
    },
  },
};
</script>

<template>
  <div class="layout">
    <div class="left-side" :style="{ width: leftWidth + '%' }">
      <div class="top-section" :style="{ height: topHeight + '%' }">
        <Canvas @moduleSelected="displayModuleDetails" />
      </div>

      <div class="horizontal-divider" @mousedown="startResize('horizontal')"></div>

      <div class="bottom-section" :style="{ height: (100 - topHeight) + '%' }">
        <Modules />
      </div>
    </div>

    <div class="vertical-divider" @mousedown="startResize('vertical')"></div>

    <div class="right-side" :style="{ width: (100 - leftWidth) + '%' }">
      <Sidebar ref="sidebar" />
    </div>
  </div>
</template>

<style>
#app {
  background-color: #353535;
  height: 100vh;
  width: 100%;
  overflow: hidden;
}

body {
  background-color: #353535;
  margin: 0;
}

.layout {
  display: flex;
  height: 100%;
  width: 100%;
  user-select: none;
  position: relative;
}

.left-side {
  background-color: #656565;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.top-section {
  flex-shrink: 0;
  overflow: auto;
  position: relative;
  scrollbar-gutter: stable both-edges;
}

.top-section::-webkit-scrollbar {
  width: 10px;
}
.top-section::-webkit-scrollbar-thumb {
  background: #999;
  border-radius: 5px;
}
.top-section::-webkit-scrollbar-track {
  background: #555;
}

.top-section {
  padding-right: 6px;
}

.bottom-section {
  background-color: #757575;
  overflow-y: auto;
}

.right-side {
  background-color: #656565;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
}

.vertical-divider {
  width: 6px;
  cursor: col-resize;
  background-color: #888;
  transition: background-color 0.2s;
}
.vertical-divider:hover {
  background-color: #aaa;
}

.horizontal-divider {
  height: 6px;
  cursor: row-resize;
  background-color: #888;
  transition: background-color 0.2s;
}
.horizontal-divider:hover {
  background-color: #aaa;
}
</style>