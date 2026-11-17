<!-- This file contains logic for how the logic gates are handled and displayed
 on the canvas, aswell as some of the wiring and zooming logic, and other some things
 like gridlines and garbage  -->

<template>
  <div class="canvas-container">
    <!-- Tab Bar -->
    <div class="tab-bar">
      <div class="tabs-left">
        <div
          v-for="tab in tabs"
          :key="tab.id"
          class="tab"
          :class="{ active: tab.isActive, 'edit-tab': tab.isEditTab }"
          @click="switchToTab(tab.id)"
          @dblclick="!tab.isEditTab && startRenaming(tab.id)"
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
          <!-- for tabs needing to be saved -->
          <span v-else class="tab-name">{{ tab.name }}<span v-if="tab.hasUnsavedChanges" class="unsaved-indicator">•</span></span>
          <button
            v-if="tab.isEditTab"
            @click.stop="saveEdit"
            class="tab-save"
            title="Save changes"
          >
            💾
          </button>
          <!-- might want to deplace icons in the future -->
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
      
      <div class="tabs-right">
        <input 
          type="file" 
          ref="fileInput" 
          style="display: none" 
          @change="handleFileSelect"
        />
        <!-- Static feedback form to the google form -->
        <a href="https://forms.gle/UaHQGf81ckFcqAtH6" target="_blank" rel="noopener noreferrer" class="icon-button feedback-button" title="Feedback Form">
          Feedback Form
        </a>
        <button @click="triggerFileInput" class="icon-button" title="Import File">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
        </button>
        <button @click="saveData" class="icon-button" title="Export Data">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="17 8 12 3 7 8"></polyline>
            <line x1="12" y1="3" x2="12" y2="15"></line>
          </svg>
        </button>
        <button @click="$emit('toggleDarkMode')" class="icon-button dark-mode-toggle" :title="darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'">
          <svg v-if="!darkMode" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
          </svg>
          <!-- svg created with help from Claude sonnet 4.5 -->
          <svg v-else xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="5"></circle>
            <line x1="12" y1="1" x2="12" y2="3"></line>
            <line x1="12" y1="21" x2="12" y2="23"></line>
            <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
            <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
            <line x1="1" y1="12" x2="3" y2="12"></line>
            <line x1="21" y1="12" x2="23" y2="12"></line>
            <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
            <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
          </svg>
        </button>
      </div>
    </div>

    <!-- Canvas Area -->
    <div class="canvas" ref="canvas" 
         @dragover.prevent 
         @drop="handleDrop" 
         @mousedown="startCanvasPan"
         :style="{
           '--grid-size': gridSize + 'px',
           '--grid-offset-x': gridOffsetX + 'px', 
           '--grid-offset-y': gridOffsetY + 'px'
         }">
      
      <svg class="wires-layer" width="100%" height="100%">
        <!-- World boundary border -->
        <rect
          :x="worldBorderRect.x"
          :y="worldBorderRect.y"
          :width="worldBorderRect.w"
          :height="worldBorderRect.h"
          fill="none"
          class="world-border"
          stroke-width="3"
          stroke-dasharray="12,6"
          pointer-events="none"
        />
        <!-- Darkened regions outside the world boundary -->
        <path
          :d="outsideBorderPath"
          fill-rule="evenodd"
          class="world-outside"
          pointer-events="none"
        />
        <g
          v-for="wire in getRenderedWires()"
          :key="'wire-' + wire.wireId"
          class="wire-group"
        >
          <path
            :d="wire.path"
            :class="['wire-path', { 'wire-path-active': wire.active, 'wire-path-unknown': wire.unknown }]"
            :stroke-width="wireStrokeWidth"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            :d="wire.path"
            stroke="transparent"
            :stroke-width="wireHitStrokeWidth"
            fill="none"
            :style="{ 'pointer-events': 'stroke' }"
            @mouseenter="onWireHover(wire.wireId, $event)"
            @mousemove="onWireMouseMove(wire.wireId, $event)"
            @mouseleave="onWireLeave(wire.wireId)"
          />
          <!-- midpoint of the wire NOTE: still shows up when not being hovered over somtimes -->
          <circle
            v-if="wireState.hoveredWireId === wire.wireId || (wireState.draggingMidpoint && wireState.draggingMidpoint.wireId === wire.wireId)"
            :cx="wire.midX"
            :cy="wire.midY"
            r="14"
            fill="transparent"
            class="midpoint-hit-area"
            @mouseenter="onWireHover(wire.wireId, $event)"
            @mousemove="onWireMouseMove(wire.wireId, $event)"
            @mouseleave="onWireLeave(wire.wireId)"
            @pointerdown.stop="onMidpointDrag(wire.wireId, $event)"
          />
          <!-- Midpoint control dot -->
          <circle
            v-if="isMidpointHovered(wire)"
            :cx="wire.midX"
            :cy="wire.midY"
            :r="midpointControlRadius"
            :stroke-width="midpointControlStrokeWidth"
            class="midpoint-control"
            @mouseenter="onWireHover(wire.wireId, $event)"
            @mousemove="onWireMouseMove(wire.wireId, $event)"
            @mouseleave="onWireLeave(wire.wireId)"
            @pointerdown.stop="onMidpointDrag(wire.wireId, $event)"
          />
          <!-- dot for branching NOTE: also shows up when not being hovered over -->
          <circle
            v-if="wire.cursorDot"
            :cx="wire.cursorDot.x"
            :cy="wire.cursorDot.y"
            r="5"
            stroke-width="1"
            class="branch-dot"
            @mouseenter="onWireHover(wire.wireId, $event)"
            @mousemove="onWireMouseMove(wire.wireId, $event)"
            @mouseleave="onWireLeave(wire.wireId)"
            @pointerdown.stop="onBranchDrag(wire.wireId, wire.cursorDot.t, $event)"
          />
        </g>
        <path
          v-if="wireState.draggingWire"
          :d="computePreviewPath()"
          class="wire-preview"
          :stroke-width="wireStrokeWidth"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
          opacity="0.7"
          stroke-dasharray="5,5"
        />
      </svg>

      <!-- Modules -->
      <template v-for="(module, key) in SYSTEM" :key="key">
        <!-- Regular modules (non wire-ports) -->
        <div
          v-if="!TRUTHTABLE[module.Truth]?.isWirePort"
          class="module"
          :class="{
            'module-selected': selectedModuleKey === key,
            'module-state-filled': isStateFilled(module),
            'module-state-on': module.State === 1
          }"
          :style="getModuleStyle(module)"
          @pointerdown="startMove(key, $event)"
          @click="moduleSelected(key, $event)"
        >
          <div
            v-if="module.Label"
            class="module-label"
            :class="`module-label-${getLabelSide(module)}`"
          >
            {{ module.Label }}
          </div>
          <div class="module-body" v-html="getModuleGraphic(module)"></div>

          <div
            v-for="(port, index) in getInputPorts(module)"
            :key="'in-' + index"
            :class="['port', 'input-port', { 'invalid-input-port': isInputPortInvalid(key, index) }]"
            @pointerdown.stop="onInputPortDown(key, index, $event)"
            @pointerup.stop="onWireDrop(key, index, $event)"
            :style="{ left: port.x + 'px', top: port.y + 'px' }"
          ></div>

          <div
            v-for="(port, index) in getOutputPorts(module)"
            :key="'out-' + index"
            class="port output-port"
            @pointerdown.stop="onPortDrag(key, index, $event)"
            :style="{ left: port.x + 'px', top: port.y + 'px' }"
          ></div>
        </div>

        <!-- Wire port  -->
        <div
          v-else-if="TRUTHTABLE[module.Truth]?.isWirePort"
          class="wire-port-module"
          :class="{ 'module-selected': selectedModuleKey === key }"
          :style="getWirePortStyle(module)"
          @pointerdown.stop="onWirePortDown(key, $event)"
          @pointerup.stop="onWirePortUp(key, $event)"
          @click.stop="moduleSelected(key, $event)"
        >
          <div class="wire-port-dot" :class="{ 'wire-port-active': module.State === 1 }"></div>
        </div>
      </template>

      <div class="trash-zone" ref="trashZone">
        Delete
      </div>
    </div>
    <!-- When user try to delete a tab -->
    <div
      v-if="showDeleteConfirm"
      class="delete-confirm-overlay"
      @click.self="cancelCloseTab"
    >
      <div class="delete-confirm-modal" role="dialog" aria-modal="true" aria-label="Confirm tab deletion">
        <h3 class="delete-confirm-title">Delete tab?</h3>
        <p class="delete-confirm-text">
          Are you sure you want to delete "{{ pendingDeleteTabName }}"?
        </p>
        <div class="delete-confirm-actions">
          <button class="delete-confirm-cancel" @click="cancelCloseTab">Cancel</button>
          <button class="delete-confirm-delete" @click="confirmCloseTab">Delete</button>
        </div>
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
  WORLD_BOUNDS,
  clampPan,
  addToPan,
  exportData,
  importData,
  refreshCanvas,
  setZoomSmooth,
  snapToGrid,
  getWiresToPort,
  getModuleSize
} from "../sim.js";
import { getAllRenderedWires } from "../wireRenderer.js";
import {
  createWireInteractionState,
  startWireDrag as wiStartWireDrag,
  startBranchDrag as wiStartBranchDrag,
  startDetachDrag as wiStartDetachDrag,
  moveWirePreview as wiMoveWirePreview,
  handleWireDrop as wiHandleWireDrop,
  handleWireDropOnCanvas as wiHandleWireDropOnCanvas,
  getPreviewWirePath as wiGetPreviewWirePath,
  startMidpointDrag as wiStartMidpointDrag,
  moveMidpoint as wiMoveMidpoint,
  stopMidpointDrag as wiStopMidpointDrag,
  setHoveredWire,
  updateHoverMousePos,
  clearHoveredWire
} from "../wireInteraction.js";

export default {
  name: "CanvasArea",
  props: {
    darkMode: {
      type: Boolean,
      default: false
    }
  },
  emits: ['moduleSelected', 'toggleDarkMode', 'notify'],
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
      wireState: createWireInteractionState(),
      isOverTrash: false,
      tabs: [],
      renamingTab: null,
      newTabName: "",
      showDeleteConfirm: false,
      pendingDeleteTabId: null,
      pendingDeleteTabName: "",
      isPanning: false,
      panStartPoint: { x: 0, y: 0 },
      selectedModuleKey: null
    };
  },
  computed: {
    gridSize() {
      return 25 * this.zoom;
    },
    gridOffsetX() {
      return (this.panX * this.zoom) % this.gridSize;
    },
    gridOffsetY() {
      return (this.panY * this.zoom) % this.gridSize;
    },
    // TODO: when zoomed all the way out, theres a snapping feeling when you hit a wall
    worldBorderRect() {
      const x = (WORLD_BOUNDS.minX + this.panX) * this.zoom;
      const y = (WORLD_BOUNDS.minY + this.panY) * this.zoom;
      const w = (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX) * this.zoom;
      const h = (WORLD_BOUNDS.maxY - WORLD_BOUNDS.minY) * this.zoom;
      return { x, y, w, h };
    },
    outsideBorderPath() {
      const b = this.worldBorderRect;
      const S = 20000;
      return `M -${S} -${S} H ${S} V ${S} H -${S} Z ` +
             `M ${b.x} ${b.y} V ${b.y + b.h} H ${b.x + b.w} V ${b.y} Z`;
    },
    wireStrokeWidth() {
      const z = this.zoom || 1;
      return Math.max(1.5, Math.min(4.5, 2 * z));
    },
    wireHitStrokeWidth() {
      return Math.max(10, this.wireStrokeWidth * 4.5);
    },
    midpointControlRadius() {
      return 6 * (this.zoom || 1);
    },
    midpointControlStrokeWidth() {
      return this.zoom || 1;
    },

  },
  mounted() {
    this.updateCanvasView();
    this.measureCanvas();
    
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
    window.addEventListener('resize', this.measureCanvas);
    this.$refs.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
  },
  
  beforeUnmount() {
    window.removeEventListener('keydown', this.handleKeydown);
    window.removeEventListener('resize', this.measureCanvas);
    if (this.$refs.canvas) {
      this.$refs.canvas.removeEventListener('wheel', this.handleWheel);
    }
  },
  methods: {
    getRenderedWires() {
      return getAllRenderedWires(this.wireState.hoveredWireId, this.wireState.hoverMousePos);
    },

    updateCanvasView() {
      this.zoom = CANVAS_VIEW.zoom;
      this.panX = CANVAS_VIEW.panX;
      this.panY = CANVAS_VIEW.panY;
    },

    measureCanvas() {
      const el = this.$refs.canvas;
      if (el) {
        CANVAS_VIEW.canvasPixelWidth = el.clientWidth;
        CANVAS_VIEW.canvasPixelHeight = el.clientHeight;
        clampPan();
        this.updateCanvasView();
      }
    },
    
    createNewTab() {
      createTab();
    },

    switchToTab(tabId) {
      switchTab(tabId);
    },

    closeTab(tabId) {
      const tab = this.tabs.find(t => t.id === tabId);
      this.pendingDeleteTabId = tabId;
      this.pendingDeleteTabName = tab?.name || "this tab";
      this.showDeleteConfirm = true;
    },

    confirmCloseTab() {
      if (this.pendingDeleteTabId !== null) {
        deleteTab(this.pendingDeleteTabId);
      }
      this.cancelCloseTab();
    },

    cancelCloseTab() {
      this.showDeleteConfirm = false;
      this.pendingDeleteTabId = null;
      this.pendingDeleteTabName = "";
    },

    // TODO: startRenaming and finishRenaming and cancelRenaming should probably just be combined
    startRenaming(tabId) {
      const tab = this.tabs.find(t => t.id === tabId);
      if (tab && !tab.isEditTab) {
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
        this.$emit('notify', 'Module Edited');
      }
    },

    saveData() {
      exportData();
      this.$emit('notify', 'File Exported');
    },

    handleFileSelect(event) {
      const file = event.target.files[0];
      if (file) {
        importData(file);
        this.$emit('notify', 'File Imported');
        // Reset file input so the same file can be imported again
        event.target.value = '';
      }
    },

    triggerFileInput() {
      this.$refs.fileInput.click();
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
      
      // Account for the module's size divided by 2 to center it
      const moduleSize = getModuleSize(this.TRUTHTABLE[moduleName]);
      const moduleHalfW = moduleSize.width / 2;
      const moduleHalfH = moduleSize.height / 2;
      
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      
      const worldX = (screenX / this.CANVAS_VIEW.zoom) - this.CANVAS_VIEW.panX - moduleHalfW;
      const worldY = (screenY / this.CANVAS_VIEW.zoom) - this.CANVAS_VIEW.panY - moduleHalfH;
      
      const newModuleKey = addModuleInstance(moduleName, worldX, worldY);
      this.selectedModuleKey = newModuleKey;
      this.$emit("moduleSelected", newModuleKey);
      this.wireState.hoveredWireId = null;
      this.$forceUpdate();
    },

    startMove(key, e) {
      // Don't start module move if we're already dragging a wire
      if (this.wireState.draggingWire) return;
      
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
      // Apply snap to grid when dropping the module
      if (this.activeKey && this.SYSTEM[this.activeKey]) {
        const pos = this.SYSTEM[this.activeKey].Position;
        updateModulePosition(this.activeKey, snapToGrid(pos.x), snapToGrid(pos.y));
      }
      
      if (this.isOverTrash && this.activeKey) {
        this.deleteModule(this.activeKey);
      }
      this.isOverTrash = false;
      this.activeKey = null;
      
      if (this.$refs.trashZone) {
        this.$refs.trashZone.style.backgroundColor = "#f8f8f8";
      }
      
      window.removeEventListener("pointermove", this.moveModule);
      window.removeEventListener("pointerup", this.stopMove);
      this.$forceUpdate();
    },

    checkIfOverTrash(worldX, worldY) {
      if (!this.$refs.trashZone || !this.activeKey || !this.SYSTEM[this.activeKey]) return;

      const trashRect = this.$refs.trashZone.getBoundingClientRect();
      const canvasRect = this.$refs.canvas.getBoundingClientRect();

      const module = this.SYSTEM[this.activeKey];
      const moduleSize = getModuleSize(this.TRUTHTABLE[module.Truth]);
      const moduleWidth = moduleSize.width;
      const moduleHeight = moduleSize.height;
      
      const screenX = (worldX + this.CANVAS_VIEW.panX) * this.CANVAS_VIEW.zoom;
      const screenY = (worldY + this.CANVAS_VIEW.panY) * this.CANVAS_VIEW.zoom;

      const centerScreenX = screenX + (moduleWidth * this.CANVAS_VIEW.zoom) / 2;
      const centerScreenY = screenY + (moduleHeight * this.CANVAS_VIEW.zoom) / 2;
      
      const absX = canvasRect.left + centerScreenX;
      const absY = canvasRect.top + centerScreenY;
      
      this.isOverTrash =
        absX > trashRect.left &&
        absX < trashRect.right &&
        absY > trashRect.top &&
        absY < trashRect.bottom;

      // TODO: looks janky
      this.$refs.trashZone.style.backgroundColor = this.isOverTrash
        ? "#ff6666"
        : "#f8f8f8";
    },

    deleteModule(key) {
      deleteModuleAndConnections(key);
      this.$emit('notify', 'Module Deleted');
      this.$forceUpdate();
    },

    moduleSelected(key, e) {
      this.selectedModuleKey = key;
      this.$emit("moduleSelected", key);
      this.wireState.hoveredWireId = null;
    },

    // --- Wire interaction methods  ---
    // some wire methods created with help from Claude sonnet 4.5
    // TODO: alot of repeat code
    onInputPortDown(moduleKey, portIndex, e) {
      // If a wire is connected to this input port, detach it
      const started = wiStartDetachDrag(this.wireState, moduleKey, portIndex, e, this.$refs.canvas);
      if (!started) return;
      this._wirePreviewMoveHandler = (evt) => {
        wiMoveWirePreview(this.wireState, evt, this.$refs.canvas);
        this.$forceUpdate();
      };
      this._wirePreviewUpHandler = () => {
        // create a wire port at endpoint
        wiHandleWireDropOnCanvas(this.wireState);
        this._cleanupWireListeners();
        this.$forceUpdate();
      };
      window.addEventListener("pointermove", this._wirePreviewMoveHandler);
      window.addEventListener("pointerup", this._wirePreviewUpHandler);
      this.$forceUpdate();
    },

    onPortDrag(fromKey, fromPort, e) {
      wiStartWireDrag(this.wireState, fromKey, fromPort, e, this.$refs.canvas);
      this._wirePreviewMoveHandler = (evt) => {
        wiMoveWirePreview(this.wireState, evt, this.$refs.canvas);
        this.$forceUpdate();
      };
      this._wirePreviewUpHandler = () => {
        wiHandleWireDropOnCanvas(this.wireState);
        this._cleanupWireListeners();
        this.$forceUpdate();
      };
      window.addEventListener("pointermove", this._wirePreviewMoveHandler);
      window.addEventListener("pointerup", this._wirePreviewUpHandler);
    },

    onBranchDrag(parentWireId, branchT, e) {
      wiStartBranchDrag(this.wireState, parentWireId, branchT, e, this.$refs.canvas);
      this._wirePreviewMoveHandler = (evt) => {
        wiMoveWirePreview(this.wireState, evt, this.$refs.canvas);
        this.$forceUpdate();
      };
      this._wirePreviewUpHandler = () => {
        wiHandleWireDropOnCanvas(this.wireState);
        this._cleanupWireListeners();
        this.$forceUpdate();
      };
      window.addEventListener("pointermove", this._wirePreviewMoveHandler);
      window.addEventListener("pointerup", this._wirePreviewUpHandler);
    },

    onWireDrop(toKey, toPort, e) {
      if (!this.wireState.draggingWire) return;
      wiHandleWireDrop(this.wireState, toKey, toPort);
      this._cleanupWireListeners();
      this.$forceUpdate();
    },

    computePreviewPath() {
      return wiGetPreviewWirePath(this.wireState);
    },

    onWireHover(wireId, event) {
      setHoveredWire(this.wireState, wireId);
      if (event) {
        const rect = this.$refs.canvas.getBoundingClientRect();
        updateHoverMousePos(this.wireState, event.clientX - rect.left, event.clientY - rect.top);
      }
      this.$forceUpdate();
    },

    onWireMouseMove(wireId, event) {
      if (this.wireState.hoveredWireId !== wireId) return;
      const rect = this.$refs.canvas.getBoundingClientRect();
      updateHoverMousePos(this.wireState, event.clientX - rect.left, event.clientY - rect.top);
      this.$forceUpdate();
    },

    onWireLeave(wireId) {
      if (this.wireState.draggingMidpoint) return;
      clearHoveredWire(this.wireState);
      this.$forceUpdate();
    },

    isMidpointHovered(wire) {
      if (this.wireState.draggingMidpoint?.wireId === wire.wireId) return true;
      if (this.wireState.hoveredWireId !== wire.wireId || !this.wireState.hoverMousePos) return false;

      const dx = this.wireState.hoverMousePos.x - wire.midX;
      const dy = this.wireState.hoverMousePos.y - wire.midY;
      const hoverRadius = 14;
      return (dx * dx + dy * dy) <= (hoverRadius * hoverRadius);
    },

    onMidpointDrag(wireId, e) {
      wiStartMidpointDrag(this.wireState, wireId, e);
      this._midpointMoveHandler = (evt) => {
        wiMoveMidpoint(this.wireState, evt, this.$refs.canvas);
        this.$forceUpdate();
      };
      this._midpointStopHandler = () => {
        wiStopMidpointDrag(this.wireState);
        window.removeEventListener("pointermove", this._midpointMoveHandler);
        window.removeEventListener("pointerup", this._midpointStopHandler);
        this._midpointMoveHandler = null;
        this._midpointStopHandler = null;
        this.$forceUpdate();
      };
      window.addEventListener("pointermove", this._midpointMoveHandler);
      window.addEventListener("pointerup", this._midpointStopHandler);
    },

    // Wire port

    getWirePortStyle(module) {
      const screenX = (module.Position.x + this.CANVAS_VIEW.panX) * this.CANVAS_VIEW.zoom;
      const screenY = (module.Position.y + this.CANVAS_VIEW.panY) * this.CANVAS_VIEW.zoom;
      return {
        left: screenX + 'px',
        top: screenY + 'px',
        transform: `scale(${this.CANVAS_VIEW.zoom})`,
        transformOrigin: '0 0',
        width: '16px',
        height: '16px'
      };
    },

    onWirePortDown(key, e) {
      if (e.shiftKey) {
        e.preventDefault();
        this.startMove(key, e);
      } else {
        wiStartWireDrag(this.wireState, key, 0, e, this.$refs.canvas);
        this._wirePreviewMoveHandler = (evt) => {
          wiMoveWirePreview(this.wireState, evt, this.$refs.canvas);
          this.$forceUpdate();
        };
        this._wirePreviewUpHandler = () => {
          wiHandleWireDropOnCanvas(this.wireState);
          this._cleanupWireListeners();
          this.$forceUpdate();
        };
        window.addEventListener("pointermove", this._wirePreviewMoveHandler);
        window.addEventListener("pointerup", this._wirePreviewUpHandler);
      }
    },

    onWirePortUp(key, e) {
      if (this.activeKey === key) {
        this.stopMove();
        return;
      }
      
      if (this.wireState.draggingWire) {
        wiHandleWireDrop(this.wireState, key, 0);
        this._cleanupWireListeners();
        this.$forceUpdate();
      }
    },

    _cleanupWireListeners() {
      if (this._wirePreviewMoveHandler) {
        window.removeEventListener("pointermove", this._wirePreviewMoveHandler);
        this._wirePreviewMoveHandler = null;
      }
      if (this._wirePreviewUpHandler) {
        window.removeEventListener("pointerup", this._wirePreviewUpHandler);
        this._wirePreviewUpHandler = null;
      }
    },

    getModuleStyle(module) {
      const screenX = (module.Position.x + this.CANVAS_VIEW.panX) * this.CANVAS_VIEW.zoom;
      const screenY = (module.Position.y + this.CANVAS_VIEW.panY) * this.CANVAS_VIEW.zoom;
      
      const style = {
        left: screenX + 'px',
        top: screenY + 'px',
        transform: `scale(${this.CANVAS_VIEW.zoom})`,
        transformOrigin: '0 0'
      };

      const moduleSize = getModuleSize(this.TRUTHTABLE[module.Truth]);
      style.width = moduleSize.width + 'px';
      style.height = moduleSize.height + 'px';

      return style;
    },

    getInputPorts(module) {
      return this.TRUTHTABLE[module.Truth]?.INPUT_PORTS || [];
    },

    isInputPortInvalid(moduleKey, portIndex) {
      return getWiresToPort(moduleKey, portIndex).length > 1;
    },

    getOutputPorts(module) {
      return this.TRUTHTABLE[module.Truth]?.OUTPUT_PORTS || [];
    },

    // IN / OUT / CLOCK show their logic state as a fill. That is done in CSS
    // via .module-state-filled / .module-state-on overriding --gate-fill, so
    // the art itself stays single-sourced in TRUTHTABLE.
    isStateFilled(module) {
      return ["IN", "OUT", "CLOCK"].includes(module.Truth);
    },

    getModuleGraphic(module) {
      // 7SEG is the one module whose parts are lit independently, so its art
      // is built per render. Colours still come from CSS, via .seg / .seg-on.
      if (module.Truth === "7SEG") {
        const seg = Array.isArray(module.State) ? module.State : [0, 0, 0, 0, 0, 0, 0];
        const on = i => (seg[i] === 1 ? " seg-on" : "");
        return `
          <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
            <rect class="seg-bezel" x="10" y="8" width="100" height="104" rx="6"/>
            <polygon class="seg${on(0)}" points="38,20 43,16 77,16 82,20 77,24 43,24"/>
            <polygon class="seg${on(1)}" points="84,22 89,26 87,50 82,54 77,50 79,26"/>
            <polygon class="seg${on(2)}" points="84,58 89,62 87,86 82,90 77,86 79,62"/>
            <polygon class="seg${on(3)}" points="38,92 43,88 77,88 82,92 77,96 43,96"/>
            <polygon class="seg${on(4)}" points="36,58 41,62 39,86 34,90 29,86 31,62"/>
            <polygon class="seg${on(5)}" points="36,22 41,26 39,50 34,54 29,50 31,26"/>
            <polygon class="seg${on(6)}" points="38,56 43,52 77,52 82,56 77,60 43,60"/>
          </svg>
        `;
      }

      return this.TRUTHTABLE[module.Truth]?.Graphic || "";
    },

    getLabelSide(module) {
      const side = module?.LabelSide;
      if (side === 'top' || side === 'right' || side === 'bottom' || side === 'left') {
        return side;
      }
      return 'top';
    },

    startCanvasPan(e) {
      if (this.activeKey || this.wireState.draggingWire || this.wireState.draggingMidpoint) {
        return;
      }
      
      if (e.button !== 0) return;
      
      const target = e.target;
      if (target.closest('.module') || 
          target.closest('.port') || 
          target.closest('.wire-group') ||
          target.closest('.midpoint-control') ||
          target.closest('.midpoint-hit-area') ||
          target.closest('.branch-dot') ||
          target.closest('.wire-port-module')) {
        return;
      }
      
      this.selectedModuleKey = null;
      this.isPanning = true;
      this.panStartPoint = { x: e.clientX, y: e.clientY };
      
      window.addEventListener('mousemove', this.doCanvasPan);
      window.addEventListener('mouseup', this.stopCanvasPan);
      
      this.$refs.canvas.style.cursor = 'grabbing';
    },

    doCanvasPan(e) {
      if (!this.isPanning) return;
      
      const deltaX = e.clientX - this.panStartPoint.x;
      const deltaY = e.clientY - this.panStartPoint.y;
      
      const worldDeltaX = deltaX / this.CANVAS_VIEW.zoom;
      const worldDeltaY = deltaY / this.CANVAS_VIEW.zoom;
      
      addToPan(worldDeltaX, worldDeltaY);
      
      this.panStartPoint = { x: e.clientX, y: e.clientY };
      this.updateCanvasView();
    },

    // TODO: sometimes mouseup doesn't fire if you release outside the window
    stopCanvasPan() {
      if (!this.isPanning) return;
      
      this.isPanning = false;
      
      window.removeEventListener('mousemove', this.doCanvasPan);
      window.removeEventListener('mouseup', this.stopCanvasPan);
      
      this.$refs.canvas.style.cursor = 'default';
    },

    handleWheel(e) {
      e.preventDefault();
      
      // Get mouse position relative to canvas
      const rect = this.$refs.canvas.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      
      // Calculate zoom change (negative deltaY = zoom in, positive = zoom out)
      // Use a smaller multiplier for smoother zooming
      const zoomDelta = -e.deltaY * 0.001;
      const currentZoom = CANVAS_VIEW.zoom;
      const newZoom = currentZoom * (1 + zoomDelta);
      
      // Apply smooth zoom with mouse position as center
      setZoomSmooth(newZoom, screenX, screenY);
      this.updateCanvasView();
    }
  }
};
</script>

<!-- Github Copilot used to help create some css -->
<!-- Also should probably be its own file-->
<style scoped>
.canvas-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.tab-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--tab-bar-bg);
  border-bottom: 1px solid var(--tab-bar-border);
  padding: 0 8px;
  gap: 2px;
  min-height: 36px;
}

.tabs-left {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 1;
  overflow-x: auto;
  overflow-y: hidden;
}

.tabs-right {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: 12px;
  flex-shrink: 0;
}

.tab {
  display: flex;
  align-items: center;
  gap: 8px;
  background: var(--tab-bg);
  border: none;
  border-radius: 4px 4px 0 0;
  padding: 8px 12px;
  cursor: pointer;
  transition: all 0.2s ease;
  max-width: 180px;
  min-width: 60px;
  color: var(--tab-color);
  font-size: 13px;
}

.tab:hover {
  background: var(--tab-bg-hover);
  color: var(--tab-color-hover);
}

.tab.active {
  background: var(--tab-active-bg);
  color: var(--tab-active-color);
  font-weight: 500;
}

.tab.edit-tab {
  background: var(--tab-edit-bg);
  color: var(--tab-edit-color);
  border-left: 3px solid #007acc;
}

.tab.edit-tab:hover {
  background: var(--tab-bg-hover);
}

.tab.edit-tab.active {
  background: var(--tab-edit-bg);
  color: var(--tab-edit-color);
  border-left: 3px solid #4fc3f7;
}

.tab-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
}

.tab-rename-input {
  background: var(--tab-rename-bg);
  border: 1px solid #007acc;
  border-radius: 3px;
  padding: 2px 4px;
  font-size: 13px;
  min-width: 60px;
  max-width: 120px;
  color: var(--tab-rename-color);
}

.tab-close {
  background: none;
  border: none;
  color: var(--tab-close-color);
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
  background: var(--new-tab-bg);
  border: none;
  border-radius: 4px;
  padding: 6px 10px;
  cursor: pointer;
  font-size: 14px;
  font-weight: bold;
  color: var(--new-tab-color);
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

.icon-button {
  background: var(--icon-btn-bg);
  border: none;
  border-radius: 4px;
  padding: 6px 10px;
  cursor: pointer;
  font-size: 16px;
  color: var(--icon-btn-color);
  text-decoration: none;
  transition: all 0.2s ease;
  min-width: 32px;
  width: 38px;
  height: 28px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
}

.icon-button:hover {
  background: #007acc;
  color: white;
  transform: translateY(-1px);
}

.icon-button:active {
  transform: translateY(0);
}

.feedback-button {
  background: #dc3545;
  color: #ffffff;
  width: auto;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
}

.feedback-button:hover {
  background: #c82333;
  color: #ffffff;
}

.canvas {
  position: relative;
  flex: 1;
  margin: 0;
  border-radius: 0;
  overflow: hidden;
  background-color: var(--bg-canvas);
  cursor: grab;
  background-image: 
    linear-gradient(to right, var(--canvas-grid-color) 1px, transparent 1px),
    linear-gradient(to bottom, var(--canvas-grid-color) 1px, transparent 1px);
  background-size: var(--grid-size, 25px) var(--grid-size, 25px);
  background-position: var(--grid-offset-x, 0px) var(--grid-offset-y, 0px);
}

.wires-layer {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
}

.delete-confirm-overlay {
  position: fixed;
  inset: 0;
  background: var(--modal-overlay);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.delete-confirm-modal {
  width: min(92vw, 360px);
  background: var(--modal-bg);
  border: 1px solid var(--modal-border);
  border-radius: 12px;
  padding: 18px;
  box-sizing: border-box;
}

.delete-confirm-title {
  margin: 0 0 8px 0;
  color: var(--modal-title-color);
  font-size: 17px;
}

.delete-confirm-text {
  margin: 0;
  color: var(--modal-label-color);
  font-size: 14px;
  line-height: 1.4;
}

.delete-confirm-actions {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.delete-confirm-cancel,
.delete-confirm-delete {
  border-radius: 8px;
  font-size: 13px;
  padding: 7px 12px;
  cursor: pointer;
}

.delete-confirm-cancel {
  background: var(--modal-cancel-bg);
  border: 1px solid var(--modal-cancel-border);
  color: var(--modal-cancel-color);
}

.delete-confirm-delete {
  background: var(--icon-btn-bg);
  border: 1px solid var(--tab-bar-border);
  color: var(--icon-btn-color);
}

.delete-confirm-delete:hover,
.delete-confirm-cancel:hover {
  background: var(--tab-bg-hover);
  color: var(--tab-color-hover);
}

.module {
  /* Size comes from getModuleStyle(), which reads MODULE_DEFAULT_SIZE in
     sim.js -- keep it there so the art, the ports and the box agree. */
  position: absolute;
  cursor: move;
  user-select: none;
  transition: transform 0.1s ease, box-shadow 0.2s ease, filter 0.15s ease;
  z-index: 10;
}

/* State-driven fill. Custom properties inherit into the inline SVG, so these
   repaint the art without re-rendering or rewriting any markup. */
.module-state-filled {
  --gate-fill: var(--gate-fill-off);
}

.module-state-filled.module-state-on {
  --gate-fill: var(--gate-fill-on);
}

.module-selected {
  filter: drop-shadow(0 0 6px var(--module-selected-glow));
  z-index: 11;
}

.module-body {
  width: 100%;
  height: 100%;
}

.module-label {
  position: absolute;
  white-space: nowrap;
  font-size: 12px;
  font-weight: 600;
  color: var(--side-title-color, #444);
  background: var(--side-detail-bg, rgba(255, 255, 255, 0.9));
  border: 1px solid var(--side-detail-border, #ccc);
  border-radius: 4px;
  padding: 2px 6px;
  pointer-events: none;
  user-select: none;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
  line-height: 1.3;
}

.module-label-top {
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-bottom: -3px;
}

.module-label-right {
  left: 100%;
  top: 50%;
  transform: translateY(-50%);
  margin-left: 4px;
}

.module-label-bottom {
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  margin-top: 4px;
}

.module-label-left {
  right: 100%;
  top: 50%;
  transform: translateY(-50%);
  margin-right: 4px;
}

.port {
  position: absolute;
  width: 10px;
  height: 10px;
  background: var(--port-fill);
  border-radius: 50%;
  border: 2px solid var(--port-border);
  cursor: pointer;
  transition: all 0.15s ease;
  z-index: 10;
}

.port::before {
  content: '';
  position: absolute;
  inset: -8px;
}

.port:hover {
  background: var(--port-hover);
  transform: scale(1.3);
}

.wire-group {
  pointer-events: none;
}

/* Wire colour is logic state. */
.wire-path {
  stroke: var(--wire-off);
}

.wire-path.wire-path-active {
  stroke: var(--wire-on);
}

/* Nothing is driving this wire yet. Dashed as well as coloured, so it still
   reads as different without relying on telling the colours apart. */
.wire-path.wire-path-unknown {
  stroke: var(--wire-unknown);
  stroke-dasharray: 6 5;
}

.wire-preview {
  stroke: var(--wire-preview);
}

.midpoint-control {
  fill: var(--wire-midpoint-fill);
  stroke: var(--wire-midpoint-stroke);
}

.branch-dot {
  fill: var(--wire-branch-fill);
  stroke: var(--wire-branch-stroke);
}

.world-border {
  stroke: var(--world-border);
}

.world-outside {
  fill: var(--world-outside-fill);
}

.wire-group path {
  pointer-events: stroke;
}

.midpoint-control {
  cursor: pointer;
  transition: all 0.15s ease;
  pointer-events: auto;
}

.midpoint-hit-area {
  pointer-events: auto;
  cursor: ew-resize;
}

.midpoint-control:hover {
  cursor: pointer;
}

.wire-port-module {
  position: absolute;
  z-index: 6;
  cursor: pointer;
}

.wire-port-module::before {
  content: '';
  position: absolute;
  inset: -8px;
}

.wire-port-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--wire-off);
  border: 2px solid var(--wire-off-border);
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  transition: background 0.15s ease;
}

.wire-port-dot.wire-port-active {
  background: var(--wire-on);
  border-color: var(--wire-on-border);
}

.wire-port-module.module-selected .wire-port-dot {
  box-shadow: 0 0 0 3px var(--select-highlight, #2196f3);
}

.branch-dot {
  cursor: crosshair;
  transition: all 0.1s ease;
  pointer-events: auto;
  opacity: 0.7;
}

.branch-dot:hover {
  r: 7;
  opacity: 1;
  cursor: crosshair;
}

.stem-dot {
  cursor: grab;
  transition: all 0.1s ease;
  pointer-events: auto;
  opacity: 0.9;
}

.stem-dot:hover {
  r: 7;
  opacity: 1;
  cursor: grab;
}

.input-port {
  left: -6px;
}

.input-port.invalid-input-port {
  background: var(--port-invalid);
  border-color: var(--port-invalid-border);
}

.input-port.invalid-input-port:hover {
  background: var(--port-invalid-hover);
  border-color: var(--port-invalid-border);
}

.output-port {
  right: -6px;
}

.trash-zone {
  position: absolute;
  bottom: 12px;
  left: 12px;
  transform: scale(1);
  transform-origin: center;
  width: 80px;
  height: 80px;
  border-radius: 50%;
  background: var(--trash-bg);
  border: 2px dashed var(--trash-border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  opacity: 0.85;
  transition: background-color 0.2s ease, transform 0.2s ease;
  z-index: 20;
}

.trash-zone:hover {
  transform: scale(1.1);
}
</style>