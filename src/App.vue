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
html, body, #app {
  height: 100%;
  width: 100%;
  margin: 0;
  padding: 0;
  background-color: #353535;
  overflow: hidden;
  font-family: "Segoe UI", sans-serif;
}

/* === MAIN FLEX LAYOUT === */
.layout {
  display: flex;
  height: 100vh;
  width: 100%;
  user-select: none;
}

/* === LEFT SIDE === */
.left-side {
  display: flex;
  flex-direction: column;
  width: 88%;
  overflow: hidden;
  background: #666;
}

/* === CANVAS AREA === */
.top-section {
  flex: 1;
  min-height: 50px;
  overflow: hidden;
  position: relative;
}

/* === MODULES AREA === */
.bottom-section {
  flex-shrink: 0;
  height: auto;
  min-height: 150px;
  background-color: #656565;
  overflow: hidden;
}

/* === RIGHT SIDE === */
.right-side {
  flex-shrink: 0;
  background: #656565;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0px;
  min-width: 200px;
}

/* === DIVIDERS === */
.vertical-divider {
  width: 6px;
  background-color: #888;
  cursor: col-resize;
  transition: background-color 0.2s;
}
.vertical-divider:hover {
  background-color: #aaa;
}

.horizontal-divider {
  height: 6px;
  background-color: #888;
  cursor: row-resize;
  transition: background-color 0.2s;
}
.horizontal-divider:hover {
  background-color: #aaa;
}

/* === CUSTOM SCROLLBARS (for right sidebar content only) === */
.right-side::-webkit-scrollbar {
  width: 8px;
}
.right-side::-webkit-scrollbar-thumb {
  background: #999;
  border-radius: 4px;
}
.right-side::-webkit-scrollbar-track {
  background: #555;
}
</style>
