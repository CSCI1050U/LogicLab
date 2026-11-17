<template>
  <div class="modules-container" :class="{ collapsed: isCollapsed }">
    <!-- Toggle Tab -->
    <div class="toggle-tab" @click="toggleCollapse">
      <span class="tab-text">{{ isCollapsed ? 'Modules ▲' : 'Modules ▼' }}</span>
    </div>
    
    <div class="modules-panel" v-show="!isCollapsed">
      <!-- "All" "Basic Gates" "Custom Modules" "Advanced Components" -->
      <div class="category-tabs">
        <button 
          v-for="category in availableCategories" 
          :key="category"
          :class="['category-tab', { active: selectedCategory === category }]"
          @click="selectedCategory = category"
        >
          {{ category }}
        </button>
      </div>
      
      <div class="modules-content">
        <button 
          class="scroll-arrow scroll-arrow-left"
          :class="{ disabled: !canScrollLeft }"
          @click="scrollLeft"
          :disabled="!canScrollLeft"
        >
          <
        </button>
        
        <div class="modules-grid" @wheel.prevent="onModulesWheel">
          <div
            v-for="([name, object]) in visibleModules"
            :key="name"
            :class="['module-item', { 'custom-module-item': isCustomModule(object) }]"
            draggable="true"
            @dragstart="onDragStart(name, $event)"
            :title="name"
          >
            <div
              v-if="isCustomModule(object)"
              class="module-options"
              @click.stop
              @mousedown.stop
            >
              <button
                class="module-options-trigger"
                type="button"
                :aria-label="`Module options for ${name}`"
                :title="`Options for ${name}`"
                draggable="false"
                @click.stop="toggleModuleMenu(name)"
                @mousedown.stop
              >
                ⋮
              </button>
              <div
                v-if="activeModuleMenu === name"
                class="module-options-menu"
                @click.stop
                @mousedown.stop
              >
                <button
                  class="module-options-item"
                  type="button"
                  @click.stop="editModuleFromMenu(name)"
                >
                  Edit module
                </button>
                <button
                  class="module-options-item"
                  type="button"
                  @click.stop="deleteModuleFromMenu(name)"
                >
                  Delete module
                </button>
              </div>
            </div>
            <div class="module-graphic" v-html="object.Graphic"></div>
            <div class="module-name">{{ name }}</div>
          </div>
        </div>
        
        <button 
          class="scroll-arrow scroll-arrow-right"
          :class="{ disabled: !canScrollRight }"
          @click="scrollRight"
          :disabled="!canScrollRight"
        >
          >
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import { TRUTHTABLE, CATEGORY_ORDER, CANVAS_VIEW, createEditTab, deleteCustomModuleEverywhere } from "../sim.js";

export default {
  name: "Modules",
  emits: ['notify'],
  data() {
    return { 
      isCollapsed: false,
      selectedCategory: "All",
      scrollOffset: 0,
      maxVisibleModules: 7,
      dragImageElement: null,
      activeModuleMenu: null
    };
  },
  computed: {
    /*
     * The registry itself, not a copy of it. It is reactive, so creating or
     * deleting a component redraws the palette without being told to.
     */
    moduleSvgs() {
      return TRUTHTABLE;
    },

    moduleCount() {
      return Object.keys(TRUTHTABLE).length;
    },

    availableCategories() {
      // Taken from the components themselves, so registering one with a new
      // category gives it a tab without editing this list.
      const present = new Set();
      Object.values(this.moduleSvgs).forEach((module) => {
        if (module.isWirePort) return;
        (module.Categories || []).forEach((category) => present.add(category));
      });

      const known = CATEGORY_ORDER.filter((category) => present.has(category));
      const rest = [...present]
        .filter((category) => !CATEGORY_ORDER.includes(category))
        .sort();

      return ["All", ...known, ...rest];
    },
    
    filteredModules() {
      const filtered = {};
      Object.entries(this.moduleSvgs).forEach(([name, module]) => {
        if (module.isWirePort) return;
        if (this.selectedCategory === "All" || (module.Categories && module.Categories.includes(this.selectedCategory))) {
          filtered[name] = module;
        }
      });
      return filtered;
    },
    
    filteredModulesArray() {
      // Sorted by the declared category order, so the palette reads the
      // way the course does: gates, then the parts built from them.
      const getPriority = (module) => {
        const categories = module?.Categories || [];
        for (let i = 0; i < CATEGORY_ORDER.length; i++) {
          if (categories.includes(CATEGORY_ORDER[i])) return i;
        }
        return CATEGORY_ORDER.length;
      };

      return Object.entries(this.filteredModules).sort(([, a], [, b]) =>
        this.selectedCategory === "All" ? getPriority(a) - getPriority(b) : 0
      );
    },
    
    canScrollLeft() {
      return this.scrollOffset > 0;
    },
    
    canScrollRight() {
      return this.scrollOffset < this.filteredModulesArray.length - this.maxVisibleModules;
    },
    
    visibleModules() {
      return this.filteredModulesArray.slice(this.scrollOffset, this.scrollOffset + this.maxVisibleModules);
    }
  },
  watch: {
    // A component appearing or disappearing shifts the palette, so go back
    // to the start of it and close any open menu.
    moduleCount() {
      this.scrollOffset = 0;
      this.activeModuleMenu = null;
      this.$nextTick(() => this.updateVisibleModules());
    }
  },
  mounted() {
    document.addEventListener("click", this.closeModuleMenu);
    window.addEventListener("resize", this.updateVisibleModules);
    this.$nextTick(() => {
      this.updateVisibleModules();
    });
  },
  beforeUnmount() {
    document.removeEventListener("click", this.closeModuleMenu);
    window.removeEventListener("resize", this.updateVisibleModules);
  },
  methods: {
    toggleCollapse() {
      this.isCollapsed = !this.isCollapsed;
    },
    
    onDragStart(name, event) {
      event.dataTransfer.setData("moduleName", name);
      
      if (this.dragImageElement && document.body.contains(this.dragImageElement)) {
        document.body.removeChild(this.dragImageElement);
      }
      
      const module = this.moduleSvgs[name];
      if (module && module.Graphic) {
        const baseSize = 64;
        const zoom = CANVAS_VIEW.zoom || 1;
        const scaledSize = baseSize * zoom;
        
        const dragImageContainer = document.createElement('div');
        dragImageContainer.innerHTML = module.Graphic;
        dragImageContainer.style.position = 'absolute';
        dragImageContainer.style.top = '-10000px';
        dragImageContainer.style.left = '-10000px';
        dragImageContainer.style.width = scaledSize + 'px';
        dragImageContainer.style.height = scaledSize + 'px';
        dragImageContainer.style.pointerEvents = 'none';
        dragImageContainer.style.display = 'flex';
        dragImageContainer.style.alignItems = 'center';
        dragImageContainer.style.justifyContent = 'center';
        
        const svg = dragImageContainer.querySelector('svg');
        if (svg) {
          svg.style.width = scaledSize + 'px';
          svg.style.height = scaledSize + 'px';
          svg.style.display = 'block';
        }
        
        document.body.appendChild(dragImageContainer);
        this.dragImageElement = dragImageContainer;
        
        event.dataTransfer.setDragImage(dragImageContainer, scaledSize / 2, scaledSize / 2);
        
        setTimeout(() => {
          if (this.dragImageElement && document.body.contains(this.dragImageElement)) {
            document.body.removeChild(this.dragImageElement);
            this.dragImageElement = null;
          }
        }, 100);
      }
    },
    

    updateVisibleModules() {
      const grid = this.$el?.querySelector('.modules-grid');
      if (!grid) {
        return;
      }

      const computedStyle = window.getComputedStyle(grid);
      const paddingLeft = parseFloat(computedStyle.paddingLeft) || 0;
      const paddingRight = parseFloat(computedStyle.paddingRight) || 0;
      const gap = parseFloat(computedStyle.columnGap || computedStyle.gap) || 0;

      const firstItem = grid.querySelector('.module-item');
      let moduleWidth = firstItem
        ? firstItem.getBoundingClientRect().width
        : 0;

      if (!moduleWidth) {
        if (window.matchMedia("(max-width: 768px)").matches) {
          moduleWidth = 59;
        } else if (window.matchMedia("(max-width: 900px)").matches) {
          moduleWidth = 69;
        } else {
          moduleWidth = 74;
        }
      }

      const availableWidth = Math.max(0, grid.clientWidth - paddingLeft - paddingRight);
      const slotWidth = moduleWidth + gap;
      const visibleCount = slotWidth > 0
        ? Math.max(1, Math.floor((availableWidth + gap) / slotWidth))
        : 1;

      this.maxVisibleModules = visibleCount;

      const maxOffset = Math.max(0, this.filteredModulesArray.length - this.maxVisibleModules);
      if (this.scrollOffset > maxOffset) {
        this.scrollOffset = maxOffset;
      }
    },

    isCustomModule(module) {
      return !!(module?.Subsystem || module?.Categories?.includes("Custom Modules"));
    },

    toggleModuleMenu(name) {
      this.activeModuleMenu = this.activeModuleMenu === name ? null : name;
    },

    closeModuleMenu() {
      this.activeModuleMenu = null;
    },

    editModuleFromMenu(name) {
      this.activeModuleMenu = null;
      createEditTab(name);
    },

    deleteModuleFromMenu(name) {
      this.activeModuleMenu = null;
      deleteCustomModuleEverywhere(name);
      this.$emit('notify', 'Module Deleted');
    },
    
    scrollLeft() {
      if (this.canScrollLeft) {
        this.scrollOffset = Math.max(0, this.scrollOffset - 1);
      }
    },
    
    scrollRight() {
      if (this.canScrollRight) {
        const maxOffset = Math.max(0, this.filteredModulesArray.length - this.maxVisibleModules);
        this.scrollOffset = Math.min(maxOffset, this.scrollOffset + 1);
      }
    },

    onModulesWheel(event) {
      const delta = Math.abs(event.deltaY) > Math.abs(event.deltaX)
        ? event.deltaY
        : event.deltaX;

      if (delta > 0) {
        this.scrollRight();
      } else if (delta < 0) {
        this.scrollLeft();
      }
    }
  },
  
  watch: {
    selectedCategory() {
      this.scrollOffset = 0;
      this.$nextTick(() => {
        this.updateVisibleModules();
      });
    },

    filteredModulesArray() {
      this.$nextTick(() => {
        this.updateVisibleModules();
      });
    }
  }
};
</script>

<style scoped>

.modules-container {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 900;
  transition: all 0.3s ease;
  max-width: 90vw;
}

.modules-container.collapsed {
  bottom: 0;
}

.toggle-tab {
  background: var(--mod-toggle-bg);
  backdrop-filter: blur(2px);
  border: 2px solid var(--mod-panel-border);
  border-bottom: none;
  border-radius: 12px 12px 0 0;
  padding: 8px 20px;
  cursor: pointer;
  transition: all 0.3s ease;
  box-shadow: 0 -4px 12px rgba(0, 0, 0, 0.08);
  margin: 0 auto;
  width: fit-content;
}

.toggle-tab:hover {
  background: var(--mod-tab-hover-bg);
  transform: translateY(-2px);
  box-shadow: 0 -6px 16px rgba(0, 0, 0, 0.12);
}



.tab-text {
  font-family: "Segoe UI", sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: var(--mod-tab-text-color);
  user-select: none;
  white-space: nowrap;
}


.modules-panel {
  background: var(--mod-panel-bg);
  backdrop-filter: blur(2px);
  border: 2px solid var(--mod-panel-border);
  border-top: none;
  border-radius: 12px 12px 12px 12px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
  animation: slideUp 0.3s ease-out;
  width: min(700px, 90vw);
}


.category-tabs {
  display: flex;
  gap: 2px;
  padding: 8px 16px;
  background: var(--mod-tab-row-bg);
  border-bottom: 2px solid var(--mod-tab-row-border);
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none; 
  -ms-overflow-style: none; 
  position: relative;
  border-radius: 12px 12px 0 0;
}

.category-tabs::-webkit-scrollbar {
  display: none; 
}

.category-tab {
  background: var(--mod-tab-bg);
  border: 2px solid var(--mod-tab-border);
  padding: 6px 16px;
  font-size: 12px;
  font-weight: 500;
  color: var(--mod-tab-color);
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
  flex-shrink: 0;
  border-radius: 8px;
  min-width: 80px;
  text-align: center;
}



.category-tab:hover {
  background: var(--mod-tab-hover-bg);
  color: var(--mod-tab-hover-color);
  border-color: #94a3b8;
  transform: translateY(-1px);
}

.category-tab.active {
  background: var(--mod-tab-active-bg);
  border-color: #3b82f6;
  color: var(--mod-tab-active-color);
  font-weight: 600;
  box-shadow: 0 2px 8px rgba(59, 130, 246, 0.2);
}

@keyframes slideUp {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.modules-content {
  padding: 12px 8px;
  height: 100px;
  display: flex;
  align-items: center;
  position: relative;
  overflow: hidden;
}


.modules-grid {
  display: flex;
  flex-wrap: nowrap;
  gap: 10px;
  align-items: center;
  height: 100%;
  flex: 1;
  justify-content: flex-start;
  padding: 0 40px;
  transition: transform 0.4s cubic-bezier(0.25, 0.46, 0.45, 0.94);
  min-width: 0;
  will-change: transform;
}


.module-item {
  background: var(--mod-item-bg);
  border: 2px solid var(--mod-item-border);
  border-radius: 10px;
  width: 74px;
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px 5px;
  transition: all 0.2s cubic-bezier(0.25, 0.8, 0.25, 1);
  cursor: grab;
  user-select: none;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  flex-shrink: 0;
  position: relative;
  overflow: visible;
}

.module-options {
  position: absolute;
  top: 2px;
  right: 2px;
  z-index: 12;
}

.module-options-trigger {
  width: 18px;
  height: 18px;
  border: 1px solid var(--mod-item-border);
  border-radius: 6px;
  background: var(--mod-tab-row-bg);
  opacity: 1;
  color: var(--mod-name-color);
  font-size: 13px;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
}

.module-options-trigger:hover {
  background: var(--mod-item-hover-bg);
  border-color: var(--mod-item-hover-border);
}

.module-options-menu {
  position: absolute;
  top: 20px;
  right: 0;
  min-width: 96px;
  background: var(--mod-tab-row-bg);
  opacity: 1;
  border: 1px solid var(--mod-panel-border);
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.14);
  padding: 4px;
  backdrop-filter: none;
}

.module-options-item {
  width: 100%;
  border: none;
  background: transparent;
  color: var(--mod-name-color);
  font-size: 11px;
  text-align: left;
  border-radius: 6px;
  padding: 5px 8px;
  cursor: pointer;
}

.module-options-item:hover {
  background: var(--mod-item-hover-bg);
}

.module-graphic {
  position: absolute;
  top: 4px;
  left: 5px;
  right: 5px;
  bottom: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.module-graphic :deep(svg) {
  width: 100% !important;
  height: 100% !important;
  max-width: 100%;
  max-height: 100%;
  pointer-events: none;
  display: block;
  position: relative;
  z-index: 1;
  overflow: visible;
}

.module-graphic :deep(svg *) {
  vector-effect: non-scaling-stroke;
}

.custom-module-item .module-graphic :deep(text) {
  display: none;
}

.module-name {
  position: absolute;
  left: 5px;
  right: 5px;
  bottom: 4px;
  height: 10px;
  font-size: 10px;
  font-weight: 500;
  color: var(--mod-name-color);
  text-align: center;
  line-height: 1.1;
  margin-top: 0;
  word-wrap: break-word;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  width: auto;
  max-width: none;
  z-index: 2;
}

.module-item:hover {
  transform: translateY(-2px) scale(1.05);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.15);
  background: var(--mod-item-hover-bg);
  border-color: var(--mod-item-hover-border);
}

.module-item:active {
  transform: translateY(-1px) scale(1.02);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
}

.scroll-arrow {
  background: var(--mod-arrow-bg);
  border: 2px solid var(--mod-arrow-border);
  border-radius: 50%;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  font-weight: bold;
  color: var(--mod-arrow-color);
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.25, 0.8, 0.25, 1);
  backdrop-filter: blur(8px);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  z-index: 10;
}

.scroll-arrow:hover:not(.disabled) {
  background: var(--mod-item-hover-bg);
  border-color: var(--mod-item-hover-border);
  color: var(--mod-tab-hover-color);
  transform: scale(1.1);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.scroll-arrow:active:not(.disabled) {
  transform: scale(1.05);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.scroll-arrow.disabled {
  opacity: 0.4;
  cursor: not-allowed;
  background: var(--mod-arrow-disabled-bg);
  color: var(--mod-arrow-disabled-color);
  border-color: rgba(226, 232, 240, 0.5);
}

.scroll-arrow-left {
  position: absolute;
  left: 8px;
}

.scroll-arrow-right {
  position: absolute;
  right: 8px;
}

@media (max-width: 900px) {
  .modules-panel {
    width: min(650px, 95vw);
  }
  
  .module-item {
    width: 69px;
    height: 75px;
  }
  
  .modules-grid {
    gap: 8px;
    padding: 0 35px;
  }
}

@media (max-width: 768px) {
  .modules-container {
    bottom: 12px;
    left: 16px;
    right: 16px;
    transform: none;
  }
  
  .modules-panel {
    width: calc(100vw - 32px);
    min-width: 0;
  }
  
  .modules-grid {
    gap: 6px;
    padding: 0 30px;
  }
  
  .module-item {
    width: 59px;
    height: 65px;
  }

  .module-graphic {
    bottom: 13px;
  }

  .module-name {
    font-size: 9px;
    height: 9px;
    line-height: 1;
  }
  
  .modules-content {
    padding: 8px 4px;
    height: 85px;
  }
  
  .scroll-arrow {
    width: 26px;
    height: 26px;
    font-size: 14px;
  }
  
  .scroll-arrow-left {
    left: 4px;
  }
  
  .scroll-arrow-right {
    right: 4px;
  }
  
  .toggle-tab {
    padding: 8px 20px;
  }
  
  .tab-text {
    font-size: 12px;
  }
  
  .category-tab {
    padding: 6px 12px;
    font-size: 12px;
  }
}
</style>
