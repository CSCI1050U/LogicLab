<template>
  <div class="modules-container" :class="[`dock-${dock}`, { collapsed: isCollapsed }]">
    <!-- Toggle Tab -->
    <div class="toggle-tab" @click="toggleCollapse">
      <span class="tab-text">Modules {{ collapseArrow }}</span>
    </div>
    
    <div class="modules-panel" v-show="!isCollapsed">
      <!-- "All" "Basic Gates" "Custom Modules" "Advanced Components" -->
      <div class="panel-header">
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

        <!-- Which edge the palette sits against. A list rather than four
             buttons laid out as a plus: the plus took a row's worth of
             height from the strip of components below it. -->
        <select
          class="dock-select"
          title="Where the palette sits"
          aria-label="Where the palette sits"
          :value="dock"
          @change="setDock($event.target.value)"
        >
          <option v-for="edge in dockEdges" :key="edge.where" :value="edge.where">
            {{ edge.arrow }} {{ edge.name }}
          </option>
        </select>
      </div>
      
      <div class="modules-content">
        <button 
          class="scroll-arrow scroll-arrow-left"
          :class="{ disabled: !canScrollLeft }"
          @click="scrollLeft"
          :disabled="!canScrollLeft"
        >
          {{ backArrow }}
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
          {{ forwardArrow }}
        </button>
      </div>
    </div>
  </div>
</template>

<script>
import {
  TRUTHTABLE,
  CATEGORY_ORDER,
  CANVAS_VIEW,
  createEditTab,
  deleteCustomModuleEverywhere,
  getModuleSize,
} from "../sim.js";

const DOCKS = ['top', 'right', 'bottom', 'left'];
const DOCK_KEY = 'moduleDock';

/* Down the left by default. It is beside the work rather than under it,
   and it costs width, which a window has more of than height -- but the
   left rather than the right, because the right is where the properties
   panel opens and two things cannot share it. */
const DEFAULT_DOCK = 'left';

function readDock() {
  try {
    const saved = localStorage.getItem(DOCK_KEY);
    return DOCKS.includes(saved) ? saved : DEFAULT_DOCK;
  } catch {
    return DEFAULT_DOCK;
  }
}

function writeDock(where) {
  try {
    localStorage.setItem(DOCK_KEY, where);
  } catch {
    // A browser that will not keep it still works; it just forgets.
  }
}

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
      activeModuleMenu: null,
      // Which edge the palette sits against. Remembered, because it is a
      // choice about how someone likes to work rather than part of any
      // one circuit.
      dock: readDock()
    };
  },
  computed: {
    /** Docked left or right, the palette is a column rather than a row. */
    isUpright() {
      return this.dock === 'left' || this.dock === 'right';
    },

    dockEdges() {
      return [
        { where: 'left', arrow: '←', name: 'Left' },
        { where: 'right', arrow: '→', name: 'Right' },
        { where: 'top', arrow: '↑', name: 'Top' },
        { where: 'bottom', arrow: '↓', name: 'Bottom' },
      ];
    },

    /** The arrows point along the strip, and at the edge it folds into. */
    backArrow() {
      return this.isUpright ? '▲' : '‹';
    },

    forwardArrow() {
      return this.isUpright ? '▼' : '›';
    },

    collapseArrow() {
      const open = { top: '▲', bottom: '▼', left: '◀', right: '▶' }[this.dock];
      const shut = { top: '▼', bottom: '▲', left: '▶', right: '◀' }[this.dock];
      return this.isCollapsed ? shut : open;
    },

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
    // The palette holds a different number of components standing up than
    // lying down, so it is measured again as soon as it has moved.
    dock(where) {
      writeDock(where);
      this.scrollOffset = 0;
      this.$nextTick(() => this.updateVisibleModules());
    },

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
      this.watchPanelSize();
    });
  },
  beforeUnmount() {
    document.removeEventListener("click", this.closeModuleMenu);
    window.removeEventListener("resize", this.updateVisibleModules);
    if (this.sizeWatcher) {
      this.sizeWatcher.disconnect();
      this.sizeWatcher = null;
    }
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
        // The thing under the pointer is the thing that will be dropped:
        // the component's own box, at the canvas's own scale, rather than
        // a square the drawing is squashed into. Ghosted, because it is
        // not on the canvas yet.
        const size = getModuleSize(module);
        const zoom = CANVAS_VIEW.zoom || 1;
        const width = size.width * zoom;
        const height = size.height * zoom;

        const dragImageContainer = document.createElement('div');
        dragImageContainer.innerHTML = module.Graphic;
        dragImageContainer.style.position = 'absolute';
        dragImageContainer.style.top = '-10000px';
        dragImageContainer.style.left = '-10000px';
        dragImageContainer.style.width = width + 'px';
        dragImageContainer.style.height = height + 'px';
        dragImageContainer.style.opacity = '0.55';
        dragImageContainer.style.pointerEvents = 'none';
        dragImageContainer.style.display = 'flex';
        dragImageContainer.style.alignItems = 'center';
        dragImageContainer.style.justifyContent = 'center';

        const svg = dragImageContainer.querySelector('svg');
        if (svg) {
          svg.style.width = width + 'px';
          svg.style.height = height + 'px';
          svg.style.display = 'block';
        }

        document.body.appendChild(dragImageContainer);
        this.dragImageElement = dragImageContainer;

        // Held at its middle, which is where the drop puts it.
        event.dataTransfer.setDragImage(dragImageContainer, width / 2, height / 2);
        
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

      // Measured along the way the strip runs: across when the palette is
      // along the top or bottom, down when it is against a side.
      const upright = this.isUpright;
      const computedStyle = window.getComputedStyle(grid);

      const padStart = parseFloat(upright ? computedStyle.paddingTop : computedStyle.paddingLeft) || 0;
      const padEnd = parseFloat(upright ? computedStyle.paddingBottom : computedStyle.paddingRight) || 0;
      const gap = parseFloat(
        (upright ? computedStyle.rowGap : computedStyle.columnGap) || computedStyle.gap
      ) || 0;

      const firstItem = grid.querySelector('.module-item');
      const measured = firstItem ? firstItem.getBoundingClientRect() : null;
      let moduleSize = measured ? (upright ? measured.height : measured.width) : 0;

      if (!moduleSize) {
        if (upright) {
          moduleSize = 80;
        } else if (window.matchMedia("(max-width: 768px)").matches) {
          moduleSize = 59;
        } else if (window.matchMedia("(max-width: 900px)").matches) {
          moduleSize = 69;
        } else {
          moduleSize = 74;
        }
      }

      // Down a side the strip is two abreast, so what is measured is how
      // many rows fit, and each row holds two.
      const columns = upright ? 2 : 1;

      const along = upright ? grid.clientHeight : grid.clientWidth;
      const available = Math.max(0, along - padStart - padEnd);
      const slot = moduleSize + gap;
      const rows = slot > 0 ? Math.max(1, Math.floor((available + gap) / slot)) : 1;
      const visibleCount = rows * columns;

      this.maxVisibleModules = visibleCount;

      const maxOffset = Math.max(0, this.filteredModulesArray.length - this.maxVisibleModules);
      if (this.scrollOffset > maxOffset) {
        this.scrollOffset = maxOffset;
      }
    },

    setDock(where) {
      this.dock = where;
    },

    /**
     * Keep the count of components in step with the room there is for
     * them.
     *
     * Measuring once, when the palette is first drawn, measures it before
     * it has settled into its final size -- so it showed four components
     * in a space with room for eight, and went on showing four however
     * large the window was. The strip is sized by the panel rather than
     * by what is in it, so there is no loop in watching it.
     */
    watchPanelSize() {
      if (typeof ResizeObserver === 'undefined') return;

      const content = this.$el?.querySelector('.modules-content');
      if (!content) return;

      // Kept off the component's reactive data on purpose. Vue wraps what
      // is declared there in a proxy, and an observer called through one
      // quietly never fires.


      this.sizeWatcher = new ResizeObserver(() => this.updateVisibleModules());
      this.sizeWatcher.observe(content);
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

/* The palette sits against one of the four edges. Everything that differs
   between them is here: where the container goes, which way the tab and
   the panel stack, and which way the strip of components runs. The parts
   inside -- the items, their menus, the category tabs -- are the same
   whichever edge it is on. */
.modules-container {
  position: absolute;
  z-index: 900;
  display: flex;
  /* Deliberately not animated. Collapsing shifts it by twenty pixels,
     which is not worth a transition, and moving it to another edge is a
     jump across the whole window -- which, slid, is slow to watch and
     slow to wait for. */
}

/* Along the bottom: the tab stands above the panel. */
.modules-container.dock-bottom {
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  flex-direction: column;
  max-width: 90vw;
}

.modules-container.dock-bottom.collapsed {
  bottom: 0;
}

/* Along the top: the same, folded over, so the tab hangs below. */
.modules-container.dock-top {
  top: 20px;
  left: 50%;
  transform: translateX(-50%);
  flex-direction: column-reverse;
  max-width: 90vw;
}

.modules-container.dock-top.collapsed {
  top: 0;
}

/* Down a side: the tab stands beside the panel rather than over it. */
.modules-container.dock-left {
  left: 20px;
  top: 20px;
  /* Stops above the delete corner rather than covering it: that corner is
     a drop target, and a palette over it cannot be dropped through. */
  bottom: 104px;
  flex-direction: row-reverse;
}

.modules-container.dock-left.collapsed {
  left: 0;
}

.modules-container.dock-right {
  right: 20px;
  top: 20px;
  bottom: 20px;
  flex-direction: row;
}

.modules-container.dock-right.collapsed {
  right: 0;
}

/* The tab is a stub sticking out of the panel, so its corners are rounded
   on the side that shows and square where it meets the panel. */
.dock-top .toggle-tab {
  border-radius: 0 0 12px 12px;
  border-bottom: 2px solid var(--mod-panel-border);
  border-top: none;
}

.dock-left .toggle-tab,
.dock-right .toggle-tab {
  display: flex;
  align-items: center;
  border-bottom: 2px solid var(--mod-panel-border);
  padding: 20px 8px;
  margin: auto 0;
}

/* Reading down the side it is on. */
.dock-left .tab-text,
.dock-right .tab-text {
  writing-mode: vertical-rl;
}

.dock-left .toggle-tab {
  border-radius: 0 12px 12px 0;
  border-left: none;
}

.dock-right .toggle-tab {
  border-radius: 12px 0 0 12px;
  border-right: none;
}

.dock-top .modules-panel {
  border-top: 2px solid var(--mod-panel-border);
  border-bottom: none;
}

/* Standing up, the panel is a column: narrow enough to leave the canvas
   usable, tall enough to be worth scrolling. */
.dock-left .modules-panel,
.dock-right .modules-panel {
  /* A definite height, not a limit: the strip is measured to decide how
     many components fit in it, and a box that is still deciding its own
     size reports one that is not what it ends up with. Here it comes from
     the container, which is stretched between the top and the bottom. */
  width: 196px;
  height: 100%;
  display: flex;
  flex-direction: column;
  border-top: 2px solid var(--mod-panel-border);
}

/* The names have a column to fit in rather than a row, so they wrap
   instead of running off the end. */
.dock-left .category-tab,
.dock-right .category-tab {
  min-width: 0;
  padding: 5px 8px;
  font-size: 11px;
  white-space: normal;
  text-align: left;
  line-height: 1.25;
}

.dock-left .panel-header,
.dock-right .panel-header {
  flex-direction: column;
  align-items: stretch;
}

.dock-left .dock-select,
.dock-right .dock-select {
  margin: 2px 6px 4px;
}

.dock-left .category-tabs,
.dock-right .category-tabs {
  flex-direction: column;
  /* Capped, so that adding custom modules lengthens the list of
     categories without shortening the strip of components below it. */
  max-height: 140px;
  overflow-x: hidden;
  overflow-y: auto;
}

.dock-left .modules-content,
.dock-right .modules-content {
  height: auto;
  flex: 1;
  min-height: 0;
  padding: 8px 12px;
}

/* Two columns rather than one: a window is far taller than a component,
   so a single file wastes half the width the panel already takes up. */
.dock-left .modules-grid,
.dock-right .modules-grid {
  display: grid;
  grid-template-columns: repeat(2, auto);
  justify-content: center;
  align-content: start;
  padding: 34px 0;
  height: 100%;
  /* With the default sizing the padding is added to the full height, so
     the strip ends up taller than the box holding it and, being centred,
     hangs out of both ends -- far enough for the paging arrow to land on
     top of the first component. */
  box-sizing: border-box;
}

/* The arrows move to the ends of the strip, whichever way it runs. */
.dock-left .scroll-arrow-left,
.dock-right .scroll-arrow-left {
  left: 50%;
  top: 2px;
  transform: translateX(-50%);
}

.dock-left .scroll-arrow-right,
.dock-right .scroll-arrow-right {
  left: 50%;
  right: auto;
  top: auto;
  bottom: 2px;
  transform: translateX(-50%);
}

.dock-left .scroll-arrow:hover:not(.disabled),
.dock-right .scroll-arrow:hover:not(.disabled) {
  transform: translateX(-50%) scale(1.1);
}

/* The header: the categories take the room, the dock buttons keep theirs. */
.panel-header {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* A list rather than four buttons laid out as a plus. The plus read well
   but took a row's worth of height away from the strip of components. */
.dock-select {
  flex-shrink: 0;
  margin: 2px 6px;
  padding: 2px 4px;
  font-family: inherit;
  font-size: 11px;
  color: var(--mod-tab-text-color);
  background: var(--mod-item-bg);
  border: 1px solid var(--mod-item-border);
  border-radius: 6px;
  cursor: pointer;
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
  box-sizing: border-box;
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
  /* Kept as short as the drawing and its name allow, because every one of
     these is a row the strip can show when the palette stands on a side.
     A gate is drawn wider than it is tall, so within this tile it is the
     width that limits how big it comes out: height can come off without
     the symbols getting any smaller. */
  height: 64px;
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
  width: 20px;
  height: 20px;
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
  top: 3px;
  left: 5px;
  right: 5px;
  bottom: 17px;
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
  bottom: 3px;
  /* Taller than the letters, because the box is clipped and a name with a
     g or a p in it loses its tail to the edge otherwise. */
  height: 14px;
  font-size: 10px;
  font-weight: 500;
  color: var(--mod-name-color);
  text-align: center;
  line-height: 14px;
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
    height: 60px;
  }
  
  .modules-grid {
    gap: 8px;
    padding: 0 35px;
  }
}

@media (max-width: 768px) {
  /* Only the docks that run across the window stretch to fit it. Setting
     both edges on every dock pinned a side dock to the far side as well,
     which left it drawn against the wrong edge entirely. */
  .modules-container.dock-bottom,
  .modules-container.dock-top {
    left: 16px;
    right: 16px;
    transform: none;
    max-width: none;
  }

  .modules-container.dock-bottom {
    bottom: 12px;
  }

  .modules-container.dock-top {
    top: 12px;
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
    height: 54px;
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
