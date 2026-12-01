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
      
      <!-- The simulation controls live here rather than floating over the
           canvas, where they covered the top of every circuit. -->
      <Control class="tab-bar-controls" @showCreateModal="$emit('showCreateModal')" />

      <div class="tabs-right">
        <input 
          type="file" 
          ref="fileInput" 
          style="display: none" 
          @change="handleFileSelect"
        />
        <!-- Opening a file sends it to the app, so it carries the arrow
             that means sending; saving brings a file back, so it carries
             the arrow that means receiving. The two were the wrong way
             round, which read as the opposite of what each one does. -->
        <button @click="triggerFileInput" class="icon-button" title="Open a circuit from a file">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="17 8 12 3 7 8"></polyline>
            <line x1="12" y1="3" x2="12" y2="15"></line>
          </svg>
        </button>
        <button @click="saveData" class="icon-button" title="Save the circuit as a file">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
        </button>
        <!-- A picture of the circuit, for a slide or a handout. -->
        <button @click="saveSvg" class="icon-button" title="Save the circuit as a picture">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
            <circle cx="8.5" cy="8.5" r="1.5"></circle>
            <polyline points="21 15 16 10 5 21"></polyline>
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
        <!-- Who wrote this and where it came from. -->
        <button @click="$emit('showAbout')" class="icon-button" title="About LogicLab">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="16" x2="12" y2="11"></line>
            <line x1="12" y1="8" x2="12.01" y2="8"></line>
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
      
      <!--
        One drawing surface for the whole circuit. Everything inside the
        transformed group is positioned in world coordinates -- where things
        sit in the circuit -- and the browser maps that to the screen. There
        is no second coordinate system to keep in step.
      -->
      <svg class="circuit-layer" width="100%" height="100%">
        <g class="world" :transform="worldTransform">
          <!-- Where the circuit ends, and the dimmed region beyond it -->
          <path
            :d="outsideBorderPath"
            fill-rule="evenodd"
            class="world-outside"
            pointer-events="none"
          />
          <rect
            :x="worldBorderRect.x"
            :y="worldBorderRect.y"
            :width="worldBorderRect.w"
            :height="worldBorderRect.h"
            fill="none"
            class="world-border"
            :stroke-width="3 / zoom"
            :stroke-dasharray="`${12 / zoom},${6 / zoom}`"
            pointer-events="none"
          />
        <CircuitWire
          v-for="wire in renderedWires"
          :key="'wire-' + wire.wireId"
          :wire="wire"
          :active="isWireActive(wire)"
          :stroke-width="wireStrokeWidth"
          :hit-stroke-width="wireHitStrokeWidth"
          :control-radius="midpointControlRadius"
          :control-stroke-width="midpointControlStrokeWidth"
          :hit-radius="midpointHitRadius"
          :dot-radius="branchDotRadius"
          @hover="onWireHover"
          @move="onWireMouseMove"
          @leave="onWireLeave"
          @midpoint-down="onMidpointDrag"
          @branch-down="onBranchDrag"
        />
          <path
            v-if="wireState.draggingWire"
            :d="computePreviewPath()"
            class="wire-preview"
            :stroke-width="wireStrokeWidth"
            fill="none"
            stroke-linecap="round"
            stroke-linejoin="round"
            opacity="0.7"
            :stroke-dasharray="`${5 / zoom},${5 / zoom}`"
          />

          <CircuitNode
            v-for="(module, key) in SYSTEM"
            :key="key"
            :node-key="key"
            :module="module"
            :selected="selectedModuleKey === key"
            @move-start="startMove"
            @select="moduleSelected"
            @input-port-down="onInputPortDown"
            @wire-drop="onWireDrop"
            @output-port-down="onPortDrag"
          @output-drop="onOutputDrop"
            @wire-port-down="onWirePortDown"
            @wire-port-up="onWirePortUp"
          />

          <!--
            Every wire's bends, above everything else on the canvas.

            Above the wires, because the strip that makes a wire easy to
            grab is wider than the wire, so beside its own wire a bend
            would be covered by whichever neighbour was drawn later.

            Above the components too, because a wire turns as soon as it
            has left its port and a component's box reaches further than
            the symbol drawn in it, so a bend often sits over the very
            component it is leaving. A bend is a small target and a
            component is a large one, so the bend goes on top.
          -->
          <WireHandle
            v-for="wire in renderedWires"
            :key="'corners-' + wire.wireId"
            :wire="wire"
            :active="isWireActive(wire)"
            :reach-radius="cornerReachRadius"
            :mark-radius="midpointControlRadius"
            :mark-stroke-width="midpointControlStrokeWidth"
            @hover="onWireHover"
            @move="onWireMouseMove"
            @leave="onWireLeave"
            @grab="onCornerDrag"
          />
        </g>
      </svg>

      <!-- Drop a component here to delete it. -->
      <div
        class="trash-zone"
        :class="{ 'trash-zone-over': isOverTrash }"
        ref="trashZone"
        role="button"
        aria-label="Delete"
        title="Drag a component here to delete it"
      >
        <svg class="trash-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4 7 H20" />
          <path d="M10 4 H14 A1 1 0 0 1 15 5 V7 H9 V5 A1 1 0 0 1 10 4 Z" />
          <path d="M6.5 7 L7.4 20 A1 1 0 0 0 8.4 21 H15.6 A1 1 0 0 0 16.6 20 L17.5 7" />
          <path d="M10 10.5 V17.5" />
          <path d="M14 10.5 V17.5" />
        </svg>
      </div>

      <!-- The component palette floats over the circuit, so it belongs to
           the canvas. Positioned against it, docking to the top is clear
           of the bar without anyone having to know how tall the bar is. -->
      <Modules @notify="$emit('notify', $event)" />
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
  beginUndoGroup,
  endUndoGroup,
  undo,
  redo,
  deleteModuleAndConnections,
  getAllTabs,
  createTab,
  switchTab,
  deleteTab,
  renameTab,
  saveEditTab,
  markEditTabAsModified,
  CANVAS_VIEW,
  WORLD_BOUNDS,
  clampPan,
  addToPan,
  exportData,
  importData,
  setZoomSmooth,
  snapToGrid,
  getModuleSize,
  getNodeSize,
  worldToScreen,
  screenToWorld
} from "../sim.js";
import { getAllRenderedWires, findNearestT } from "../wireRenderer.js";
import { exportSvgFile } from "../svgExport.js";
import {
  createWireInteractionState,
  startWireDrag as wiStartWireDrag,
  startBranchDrag as wiStartBranchDrag,
  startDetachDrag as wiStartDetachDrag,
  startReverseWireDrag as wiStartReverseWireDrag,
  handleReverseWireDrop as wiHandleReverseWireDrop,
  moveWirePreview as wiMoveWirePreview,
  handleWireDrop as wiHandleWireDrop,
  handleWireDropOnCanvas as wiHandleWireDropOnCanvas,
  getPreviewWirePath as wiGetPreviewWirePath,
  startCornerDrag as wiStartCornerDrag,
  moveCorner as wiMoveCorner,
  stopCornerDrag as wiStopCornerDrag,
  setHoveredWire,
  updateHoverMousePos,
  clearHoveredWire
} from "../wireInteraction.js";

// How far the pointer must move before pressing on a wire counts as
// drawing a new one from it rather than just clicking the wire.
const BRANCH_DRAG_THRESHOLD = 3;

import Control from "./Control.vue";
import Modules from "./Modules.vue";
import CircuitNode from "./CircuitNode.vue";
import CircuitWire from "./CircuitWire.vue";
import WireHandle from "./WireHandle.vue";

export default {
  name: "CanvasArea",
  components: { Control, Modules, CircuitNode, CircuitWire, WireHandle },
  props: {
    darkMode: {
      type: Boolean,
      default: false
    }
  },
  emits: ['moduleSelected', 'toggleDarkMode', 'notify', 'showCreateModal', 'showAbout'],
  data() {
    return {
      SYSTEM,
      TRUTHTABLE,
      CANVAS_VIEW,

      activeKey: null,
      offset: { x: 0, y: 0 },
      wireState: createWireInteractionState(),
      isOverTrash: false,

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
    /*
     * Read straight from the engine rather than copied into this component
     * and kept in step by hand. Both are reactive, so a change to either
     * redraws whatever is showing it.
     */
    zoom() {
      return CANVAS_VIEW.zoom;
    },
    panX() {
      return CANVAS_VIEW.panX;
    },
    panY() {
      return CANVAS_VIEW.panY;
    },
    tabs() {
      return getAllTabs();
    },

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
      return {
        x: WORLD_BOUNDS.minX,
        y: WORLD_BOUNDS.minY,
        w: WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX,
        h: WORLD_BOUNDS.maxY - WORLD_BOUNDS.minY,
      };
    },
    outsideBorderPath() {
      const b = this.worldBorderRect;
      const S = 100000;
      return `M -${S} -${S} H ${S} V ${S} H -${S} Z ` +
             `M ${b.x} ${b.y} V ${b.y + b.h} H ${b.x + b.w} V ${b.y} Z`;
    },
    /**
     * Where the circuit sits on screen.
     *
     * Applied once, to the group holding everything, so every component and
     * wire inside it is positioned purely by where it is in the circuit.
     */
    worldTransform() {
      return `scale(${this.zoom}) translate(${this.panX}, ${this.panY})`;
    },

    /*
     * Widths and radii below are divided by the zoom because they are drawn
     * inside that scaled group: dividing first means a wire stays the same
     * thickness on screen however far in the canvas is zoomed, which is
     * what makes a circuit readable at every size.
     */
    wireStrokeWidth() {
      const z = this.zoom || 1;
      return Math.max(1.5, Math.min(4.5, 2 * z)) / z;
    },
    wireHitStrokeWidth() {
      const z = this.zoom || 1;
      return Math.max(10, Math.max(1.5, Math.min(4.5, 2 * z)) * 4.5) / z;
    },
    midpointControlRadius() {
      return 6;
    },
    midpointControlStrokeWidth() {
      return 1;
    },
    midpointHitRadius() {
      return 14 / (this.zoom || 1);
    },
    cornerReachRadius() {
      return 11 / (this.zoom || 1);
    },

    /**
     * The wires, worked out once per redraw.
     *
     * Both the wires and their handles read this, so the two passes are
     * always looking at the same routes.
     */
    renderedWires() {
      return this.getRenderedWires();
    },
    branchDotRadius() {
      return 5 / (this.zoom || 1);
    },
  },
  mounted() {
    this.measureCanvas();
    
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


    measureCanvas() {
      const el = this.$refs.canvas;
      if (el) {
        CANVAS_VIEW.canvasPixelWidth = el.clientWidth;
        CANVAS_VIEW.canvasPixelHeight = el.clientHeight;
        clampPan();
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

    saveSvg() {
      exportSvgFile();
    },

    triggerFileInput() {
      this.$refs.fileInput.click();
    },

    /** Is the user typing, rather than working on the canvas? */
    isTypingTarget(target) {
      if (!target) return false;
      if (target.isContentEditable) return true;
      return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
    },

    handleKeydown(e) {
      // Undo and redo, the way every other tool spells them. Not while
      // something is being typed into, where the same keys mean undoing
      // the typing.
      if ((e.ctrlKey || e.metaKey) && !this.isTypingTarget(e.target)) {
        const key = e.key.toLowerCase();

        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          undo();
          return;
        }

        if (key === 'y' || (key === 'z' && e.shiftKey)) {
          e.preventDefault();
          redo();
          return;
        }
      }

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
      
      const dropped = screenToWorld(screenX, screenY);
      const worldX = dropped.x - moduleHalfW;
      const worldY = dropped.y - moduleHalfH;
      
      const newModuleKey = addModuleInstance(moduleName, worldX, worldY);
      this.selectedModuleKey = newModuleKey;
      this.$emit("moduleSelected", newModuleKey);
      this.wireState.hoveredWireId = null;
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
      
      const { x: worldX, y: worldY } = screenToWorld(screenX, screenY);
      
      this.offset.x = worldX - module.Position.x;
      this.offset.y = worldY - module.Position.y;
      
      // A drag reports a new position on every pointer move. All of them
      // together are one change to the person making it, so they are one
      // step to take back.
      beginUndoGroup();

      window.addEventListener("pointermove", this.moveModule);
      window.addEventListener("pointerup", this.stopMove);
    },

    moveModule(e) {
      if (!this.activeKey) return;
      const rect = this.$refs.canvas.getBoundingClientRect();
      
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;
      
      const { x: worldX, y: worldY } = screenToWorld(screenX, screenY);
      
      const x = worldX - this.offset.x;
      const y = worldY - this.offset.y;
      
      updateModulePosition(this.activeKey, x, y);
      this.checkIfOverTrash(x, y);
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
      
      endUndoGroup();

      window.removeEventListener("pointermove", this.moveModule);
      window.removeEventListener("pointerup", this.stopMove);
    },

    checkIfOverTrash(worldX, worldY) {
      if (!this.$refs.trashZone || !this.activeKey || !this.SYSTEM[this.activeKey]) return;

      const trashRect = this.$refs.trashZone.getBoundingClientRect();
      const canvasRect = this.$refs.canvas.getBoundingClientRect();

      const module = this.SYSTEM[this.activeKey];
      const moduleSize = getNodeSize(module);
      const moduleWidth = moduleSize.width;
      const moduleHeight = moduleSize.height;
      
      const { x: screenX, y: screenY } = worldToScreen(worldX, worldY);

      const centerScreenX = screenX + (moduleWidth * this.CANVAS_VIEW.zoom) / 2;
      const centerScreenY = screenY + (moduleHeight * this.CANVAS_VIEW.zoom) / 2;
      
      const absX = canvasRect.left + centerScreenX;
      const absY = canvasRect.top + centerScreenY;
      
      this.isOverTrash =
        absX > trashRect.left &&
        absX < trashRect.right &&
        absY > trashRect.top &&
        absY < trashRect.bottom;

    },

    deleteModule(key) {
      deleteModuleAndConnections(key);
      this.$emit('notify', 'Module Deleted');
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
      // A wire already here is lifted off and can be dropped elsewhere. An
      // empty input starts a new wire instead, drawn back towards whatever
      // will drive it: signals still run one way, but when ports are
      // crowded the input is often the end that is easy to reach.
      const detached = wiStartDetachDrag(this.wireState, moduleKey, portIndex, e, this.$refs.canvas);
      if (!detached) {
        wiStartReverseWireDrag(this.wireState, moduleKey, portIndex, e, this.$refs.canvas);
      }
      this._wirePreviewMoveHandler = (evt) => {
        wiMoveWirePreview(this.wireState, evt, this.$refs.canvas);
        };
      this._wirePreviewUpHandler = () => {
        // create a wire port at endpoint
        wiHandleWireDropOnCanvas(this.wireState);
        this._cleanupWireListeners();
        };
      window.addEventListener("pointermove", this._wirePreviewMoveHandler);
      window.addEventListener("pointerup", this._wirePreviewUpHandler);
    },

    /**
     * A wire dropped on an output port.
     *
     * Either it was drawn from an empty input, or it was lifted off an
     * input and brought here. Both mean this output should drive that
     * input.
     */
    onOutputDrop(fromKey, fromPort) {
      if (!this.wireState.draggingWire) return;
      if (!wiHandleReverseWireDrop(this.wireState, fromKey, fromPort)) return;

      this._cleanupWireListeners();
    },

    onPortDrag(fromKey, fromPort, e) {
      wiStartWireDrag(this.wireState, fromKey, fromPort, e, this.$refs.canvas);
      this._wirePreviewMoveHandler = (evt) => {
        wiMoveWirePreview(this.wireState, evt, this.$refs.canvas);
        };
      this._wirePreviewUpHandler = () => {
        wiHandleWireDropOnCanvas(this.wireState);
        this._cleanupWireListeners();
        };
      window.addEventListener("pointermove", this._wirePreviewMoveHandler);
      window.addEventListener("pointerup", this._wirePreviewUpHandler);
    },

    onBranchDrag(parentWireId, branchT, e) {
      // Nothing happens until the pointer actually moves. Branching splits
      // the wire and leaves a junction behind, so doing it on the press
      // would mean a stray click on a wire litters the circuit with them.
      const rect = this.$refs.canvas.getBoundingClientRect();
      const origin = { x: e.clientX, y: e.clientY };
      let started = false;

      const begin = () => {
        // Dragging the dot knows where along the wire it is. Dragging the
        // wire itself does not, so the point is worked out from where the
        // pointer went down, not from where it has got to.
        const t = branchT === null
          ? findNearestT(parentWireId, origin.x - rect.left, origin.y - rect.top)
          : branchT;

        wiStartBranchDrag(this.wireState, parentWireId, t, e, this.$refs.canvas);
        started = true;
      };

      this._wirePreviewMoveHandler = (evt) => {
        if (!started) {
          if (Math.hypot(evt.clientX - origin.x, evt.clientY - origin.y) < BRANCH_DRAG_THRESHOLD) return;
          begin();
        }
        wiMoveWirePreview(this.wireState, evt, this.$refs.canvas);
      };

      this._wirePreviewUpHandler = () => {
        if (started) wiHandleWireDropOnCanvas(this.wireState);
        this._cleanupWireListeners();
      };

      window.addEventListener("pointermove", this._wirePreviewMoveHandler);
      window.addEventListener("pointerup", this._wirePreviewUpHandler);
    },

    computePreviewPath() {
      return wiGetPreviewWirePath(this.wireState);
    },

    onWireDrop(toKey, toPort, e) {
      if (!this.wireState.draggingWire) return;
      wiHandleWireDrop(this.wireState, toKey, toPort);
      this._cleanupWireListeners();
    },

    onWireHover(wireId, event) {
      setHoveredWire(this.wireState, wireId);
      if (event) {
        const rect = this.$refs.canvas.getBoundingClientRect();
        updateHoverMousePos(this.wireState, event.clientX - rect.left, event.clientY - rect.top);
      }
    },

    onWireMouseMove(wireId, event) {
      if (this.wireState.hoveredWireId !== wireId) return;
      const rect = this.$refs.canvas.getBoundingClientRect();
      updateHoverMousePos(this.wireState, event.clientX - rect.left, event.clientY - rect.top);
    },

    onWireLeave(wireId) {
      if (this.wireState.draggingCorner) return;
      clearHoveredWire(this.wireState);
    },

    /** The pointer is on this wire, or its midpoint is being dragged. */
    isWireActive(wire) {
      return this.wireState.hoveredWireId === wire.wireId
        || this.wireState.draggingCorner?.wireId === wire.wireId;
    },


    onCornerDrag(wireId, cornerIndex, e) {
      wiStartCornerDrag(this.wireState, wireId, cornerIndex, e);

      this._cornerMoveHandler = (evt) => wiMoveCorner(this.wireState, evt);
      this._cornerStopHandler = () => {
        wiStopCornerDrag(this.wireState);
        window.removeEventListener("pointermove", this._cornerMoveHandler);
        window.removeEventListener("pointerup", this._cornerStopHandler);
        this._cornerMoveHandler = null;
        this._cornerStopHandler = null;
      };

      window.addEventListener("pointermove", this._cornerMoveHandler);
      window.addEventListener("pointerup", this._cornerStopHandler);
    },

    // Wire port

    onWirePortDown(key, e) {
      // A junction is a thing on the canvas, so dragging it moves it, the
      // same as dragging anything else. It used to start a new wire unless
      // shift was held, which is not a thing anyone would guess, and left
      // junctions looking fixed in place. Starting a wire from one is the
      // shift gesture now -- and rarely needed, since any wire can be
      // branched from anywhere along it.
      if (!e.shiftKey) {
        e.preventDefault();
        this.startMove(key, e);
      } else {
        wiStartWireDrag(this.wireState, key, 0, e, this.$refs.canvas);
        this._wirePreviewMoveHandler = (evt) => {
          wiMoveWirePreview(this.wireState, evt, this.$refs.canvas);
            };
        this._wirePreviewUpHandler = () => {
          wiHandleWireDropOnCanvas(this.wireState);
          this._cleanupWireListeners();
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

    startCanvasPan(e) {
      if (this.activeKey || this.wireState.draggingWire || this.wireState.draggingCorner) {
        return;
      }
      
      if (e.button !== 0) return;
      
      const target = e.target;
      if (target.closest('.modules-container') ||
          target.closest('.module') || 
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
      // The palette floats over the canvas and is a child of it, so a
      // wheel turned inside it arrives here as well. Scrolling a palette
      // is not zooming a circuit: left alone, it both pages the strip of
      // components and zooms the canvas underneath it.
      if (e.target?.closest?.('.modules-container')) return;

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
  padding: 3px 8px;
  gap: 2px;
  /* Wraps onto another row when there is not the width for one, rather
     than squeezing the controls until they cannot be read. Nothing is
     positioned against it, so it is free to be whatever height it needs. */
  flex-wrap: wrap;
  row-gap: 4px;
  min-height: 42px;
  box-sizing: border-box;
}

.tabs-left {
  display: flex;
  align-items: center;
  gap: 2px;
  /* Shares the bar with the controls rather than taking all of it, and
     gives way first when there is not enough room: a tab strip can scroll,
     a row of buttons cannot. */
  /* Below the width it asks for here the bar wraps instead, and the tabs
     keep a row to themselves. */
  flex: 1 1 240px;
  min-width: 0;
  overflow-x: auto;
  overflow-y: hidden;
}

.tab-bar-controls {
  flex: 0 0 auto;
  margin: 0 12px;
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

.circuit-layer {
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

.wire-preview {
  stroke: var(--wire-preview);
}

.world-border {
  stroke: var(--world-border);
}

.world-outside {
  fill: var(--world-outside-fill);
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
  color: var(--trash-mark);
  opacity: 0.85;
  transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
  z-index: 20;
}

.trash-zone:hover {
  transform: scale(1.1);
}

/* Carrying a component over it. Set as a class rather than written onto
   the element's style, which had the light theme's colours written into
   it and so repainted the zone white whenever a drag passed by in the
   dark one. */
.trash-zone-over {
  background: var(--trash-bg-over);
  border-color: var(--trash-border-over);
  border-style: solid;
  color: var(--trash-mark-over);
  opacity: 1;
}

.trash-icon {
  width: 34px;
  height: 34px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>