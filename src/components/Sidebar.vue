<template>
  <div>
    <div
      v-if="selectedModule"
      class="module-details"
    >
      <button class="close-btn" @click="closeSidebar" title="Close">
        ×
      </button>

      <h3>Module Details</h3>

      <p><strong>Type:</strong> {{ selectedModule.Truth }}</p>
      <p><strong>State:</strong> {{ selectedModule.State }}</p>

      <p v-if="canSetFacing">
        <strong>Facing:</strong>
        <select
          id="module-facing"
          class="input-count-select"
          :value="facing"
          @change="setFacing($event.target.value)"
        >
          <option v-for="point in facings" :key="point" :value="point">{{ pointName(point) }}</option>
        </select>
      </p>

      <p v-if="canSetInputs">
        <strong>Inputs:</strong>
        <select
          id="gate-inputs"
          class="input-count-select"
          :value="inputCount"
          @change="setInputCount($event.target.value)"
        >
          <option v-for="count in inputCountChoices" :key="count" :value="count">{{ count }}</option>
        </select>
      </p>

      <button
        v-if="selectedModule.Truth === 'IN'"
        @click="toggleInputState"
        class="toggle-btn"
      >
        Toggle Input
      </button>

      <div
        v-if="selectedModule.Truth === 'CLOCK'"
        class="clock-control"
      >
        <label for="clock-steps">Steps per level</label>
        <input
          id="clock-steps"
          type="number"
          min="1"
          max="99"
          step="1"
          class="clock-steps-input"
          :value="clockSteps"
          @input="setClockSteps($event.target.value)"
        />
        <p class="clock-hint">
          The clock holds each value, 0 and then 1, for this many simulation
          steps. One step is one gate delay. Raise this number if a circuit you
          built from gates does not have enough time to settle.
        </p>
      </div>

      <button
        v-if="isCreatedModule"
        @click="editModule"
        class="edit-module-btn"
      >
        Edit Module
      </button>

      <button
        v-if="!isWirePort"
        @click="showLabelEditor"
        class="label-btn"
      >
        {{ selectedModule.Label ? 'Edit Label' : 'Add Label' }}
      </button>

      <button
        v-if="isWirePort"
        @click="deleteSelectedModule"
        class="delete-wire-port-btn"
      >
        Delete Wire Port
      </button>

      <button
        v-if="!isWirePort"
        @click="deleteSelectedModule"
        class="delete-module-btn"
      >
        Delete Module
      </button>
    </div>

    <!-- Label Modal -->
    <div v-if="showLabelModal" class="label-modal-overlay" @click.self="cancelLabelModal">
      <div class="label-modal" role="dialog" aria-modal="true" aria-label="Edit label">
        <h3>{{ selectedModule?.Label ? 'Edit Label' : 'Add Label' }}</h3>
        <input
          ref="labelInput"
          v-model="labelText"
          type="text"
          class="label-input"
          placeholder="Enter label..."
          maxlength="30"
          @keyup.enter="saveLabel"
          @keyup.esc="cancelLabelModal"
        />
        <div class="label-side-selector">
          <p class="label-side-title">Label Position</p>
          <div class="label-side-segmented" role="group" aria-label="Select label position">
            <button
              v-for="side in labelSides"
              :key="side"
              type="button"
              class="label-side-btn"
              :class="{ 'label-side-btn-active': selectedLabelSide === side }"
              :disabled="!availableLabelSides.includes(side)"
              :title="availableLabelSides.includes(side) ? `Place label on ${side}` : `${side} side unavailable (port present)`"
              @click="selectLabelSide(side)"
            >
              {{ side.charAt(0).toUpperCase() + side.slice(1) }}
            </button>
          </div>
        </div>
        <div class="label-modal-actions">
          <button class="label-save-btn" @click="saveLabel">Save</button>
          <button class="label-cancel-btn" @click="cancelLabelModal">Cancel</button>
          <button v-if="selectedModule?.Label" class="label-remove-btn" @click="removeLabel">Remove</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { 
  SYSTEM, 
  TRUTHTABLE,
  createModule, 
  updateCurrentNodes,
  createEditTab,
  deleteModuleAndConnections,
  getNodeDefinition,
  getNodeFacing,
  setModuleLabel,
  setModuleInputCount,
  setModuleFacing,
  defaultLabelSide,
  freeLabelSides,
  FACINGS,
  isScalableGate,
  MIN_INPUT_COUNT,
  MAX_INPUT_COUNT,
  DEFAULT_INPUT_COUNT,
  CLOCK_DEFAULT_HALF_PERIOD
} from '../sim.js';

export default {
  name: 'Sidebar',
  emits: ['notify'],
  data() {
    return {
      selectedModule: null,
      selectedKey: null,
      showLabelModal: false,
      labelText: '',
      selectedLabelSide: 'top'
    };
  },
  mounted() {
    window.addEventListener('keydown', this.onKeyDown);
  },

  beforeUnmount() {
    window.removeEventListener('keydown', this.onKeyDown);
  },

  computed: {
    isCreatedModule() {
      if (!this.selectedModule || !this.selectedKey) return false;
      const truthType = this.selectedModule.Truth;
      return TRUTHTABLE[truthType] && TRUTHTABLE[truthType].Subsystem;
    },
    isWirePort() {
      if (!this.selectedModule) return false;
      return !!getNodeDefinition(this.selectedModule)?.isWirePort;
    },
    clockSteps() {
      if (!this.selectedModule || this.selectedModule.Truth !== 'CLOCK') return CLOCK_DEFAULT_HALF_PERIOD;
      return this.selectedModule.HalfPeriod ?? CLOCK_DEFAULT_HALF_PERIOD;
    },
    canSetFacing() {
      return !!this.selectedModule && !this.isWirePort;
    },
    facings() {
      return FACINGS;
    },
    facing() {
      return getNodeFacing(this.selectedModule);
    },
    canSetInputs() {
      return !!this.selectedModule && isScalableGate(this.selectedModule.Truth);
    },
    inputCount() {
      if (!this.canSetInputs) return DEFAULT_INPUT_COUNT;
      return this.selectedModule.InputCount ?? DEFAULT_INPUT_COUNT;
    },
    inputCountChoices() {
      const choices = [];
      for (let count = MIN_INPUT_COUNT; count <= MAX_INPUT_COUNT; count += 1) {
        choices.push(count);
      }
      return choices;
    },
    labelSides() {
      return ['top', 'right', 'bottom', 'left'];
    },
    availableLabelSides() {
      if (!this.selectedModule) return this.labelSides;
      return freeLabelSides(getNodeDefinition(this.selectedModule));
    }
  },

  methods: {
    resetLabelModalState() {
      this.showLabelModal = false;
      this.labelText = '';
      this.selectedLabelSide = 'top';
    },

    closeSidebar() {
      this.selectedModule = null;
      this.selectedKey = null;
    },

    displayModuleDetails(key) {
      // The node itself, not a copy of it. It is reactive, so what is shown
      // here follows the component as the simulation changes it, and as the
      // user relabels it.
      this.selectedKey = key;
      this.selectedModule = SYSTEM[key] || null;
    },

    toggleInputState() {
      if (this.selectedModule && this.selectedModule.Truth === "IN") {
        this.selectedModule.State = this.selectedModule.State === 1 ? 0 : 1;
        updateCurrentNodes(this.selectedKey, this.selectedModule.State);
        this.$forceUpdate();
      }
    },

    setClockSteps(value) {
      if (!this.selectedModule || this.selectedModule.Truth !== 'CLOCK') return;

      const parsed = Math.round(Number(value));
      if (!Number.isFinite(parsed)) return;

      this.selectedModule.HalfPeriod = Math.max(1, Math.min(99, parsed));
      // Restart the count, so the change takes effect from the next step
      // rather than part way through the level the clock is already holding.
      // The count lives in the clock's own memory, which is InternalState.
      this.selectedModule.InternalState = null;

      this.$forceUpdate();
    },

    pointName(point) {
      return point.charAt(0).toUpperCase() + point.slice(1);
    },

    setFacing(value) {
      if (!this.selectedKey) return;
      setModuleFacing(this.selectedKey, value);
      this.$forceUpdate();
    },

    /**
     * A dropdown rather than a spinner, so the gate is redrawn once, when a
     * number is chosen, instead of at every number on the way there.
     */
    setInputCount(value) {
      if (!this.selectedKey) return;

      const result = setModuleInputCount(this.selectedKey, value);
      if (!result) return;

      if (result.removedWires > 0) {
        this.$emit(
          'notify',
          result.removedWires === 1 ? '1 wire removed' : `${result.removedWires} wires removed`
        );
      }

      this.$forceUpdate();
    },

    editModule() {
      if (this.selectedModule && this.selectedKey) {
        const truthType = this.selectedModule.Truth;
        createEditTab(truthType);
      }
    },

    deleteSelectedModule() {
      if (!this.selectedKey) return;

      deleteModuleAndConnections(this.selectedKey);
      this.closeSidebar();
      this.$emit('notify', 'Module Deleted');
    },

    /** Is the user typing, rather than working on the canvas? */
    isTypingTarget(target) {
      if (!target) return false;
      if (target.isContentEditable) return true;
      return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
    },

    /**
     * Delete removes the selected component.
     *
     * Handled here because this is where the selection and the delete
     * already live. It stays out of the way of anything the user might be
     * typing into, and of any dialog that is open, since Delete belongs to
     * whatever is on top.
     */
    onKeyDown(event) {
      if (event.key !== 'Delete') return;
      if (this.isTypingTarget(event.target)) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (!this.selectedKey) return;

      event.preventDefault();
      this.deleteSelectedModule();
    },

    showLabelEditor() {
      this.labelText = this.selectedModule?.Label || '';
      const preferredSide = this.selectedModule?.LabelSide
        || defaultLabelSide(getNodeDefinition(this.selectedModule), this.facing);
      this.selectedLabelSide = this.availableLabelSides.includes(preferredSide)
        ? preferredSide
        : (this.availableLabelSides[0] || 'top');
      this.showLabelModal = true;
      this.$nextTick(() => {
        if (this.$refs.labelInput) {
          this.$refs.labelInput.focus();
          this.$refs.labelInput.select();
        }
      });
    },

    selectLabelSide(side) {
      if (this.availableLabelSides.includes(side)) {
        this.selectedLabelSide = side;
      }
    },

    saveLabel() {
      if (this.selectedKey) {
        setModuleLabel(this.selectedKey, this.labelText.trim(), this.selectedLabelSide);
      }
      this.resetLabelModalState();
    },

    cancelLabelModal() {
      this.resetLabelModalState();
    },

    removeLabel() {
      if (this.selectedKey) {
        setModuleLabel(this.selectedKey, '');
      }
      this.resetLabelModalState();
    },
  },
};
</script>

<style scoped>

.module-details {
  position: absolute;
  top: 50%;
  right: 16px;
  transform: translateY(-50%);
  z-index: 900;
  animation: slideLeft 0.3s ease-out;
  width: 180px;
  max-height: 70vh;
  overflow-y: auto;
  padding: 12px;
  background: var(--side-detail-bg);
  border: 2px solid var(--side-detail-border);
  border-radius: 10px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
  backdrop-filter: blur(2px);
}

.close-btn {
  display: block;
  margin-left: auto;
  margin-bottom: 10px;
  background: var(--side-close-bg);
  border: 2px solid var(--side-close-border);
  border-radius: 50%;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  font-weight: bold;
  color: var(--side-close-color);
  cursor: pointer;
  transition: all 0.2s ease;
  padding: 0;
  line-height: 1;
}

.close-btn:hover {
  background: #ff4757;
  border-color: #ff4757;
  color: white;
  transform: scale(1.1);
}

@keyframes slideLeft {
  from {
    opacity: 0;
    transform: translate(20px, -50%);
  }
  to {
    opacity: 1;
    transform: translate(0, -50%);
  }
}

button {
  padding: 10px 15px;
  font-size: 15px;
  border: 2px solid var(--side-btn-border);
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  background: var(--side-btn-bg);
  color: var(--side-btn-color);
  font-weight: 500;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

button:hover {
  background: var(--mod-item-hover-bg, rgba(248, 250, 252, 0.98));
  border-color: #94a3b8;
  color: var(--ctrl-btn-hover-color, #2d3748);
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

button.active {
  background: #4caf50;
  border-color: #4caf50;
  color: white;
}

button:active {
  transform: translateY(0) scale(0.98);
}

.clock-control {
  margin-top: 12px;
  text-align: left;
}

.clock-control label {
  display: block;
  margin-bottom: 4px;
  font-size: 12px;
  font-weight: 600;
}

.clock-steps-input {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 8px;
  font-size: 13px;
  border: 2px solid var(--side-detail-border);
  border-radius: 6px;
  background: var(--side-detail-bg);
  color: inherit;
}

.clock-hint {
  margin: 6px 0 0;
  font-size: 11px;
  line-height: 1.4;
  opacity: 0.75;
}

/* Sits inline in its row, like the value in every other row. */
.input-count-select {
  margin-left: 4px;
  padding: 1px 4px;
  font-family: inherit;
  font-size: 14px;
  color: var(--side-text-color);
  border: 1px solid var(--side-detail-border);
  border-radius: 4px;
  background: var(--side-detail-bg);
  cursor: pointer;
}

.toggle-btn {
  margin-top: 12px;
  background: #f59e0b;
  border-color: #f59e0b;
  color: #fff;
}

.toggle-btn:hover {
  background: #d97706;
  border-color: #d97706;
}

.edit-module-btn {
  margin-top: 12px;
  background: #3b82f6;
  border-color: #3b82f6;
  color: #fff;
}

.edit-module-btn:hover {
  background: #1d4ed8;
  border-color: #1d4ed8;
}

.delete-wire-port-btn {
  margin-top: 12px;
  background: #ef4444;
  border-color: #ef4444;
  color: #fff;
}

.delete-wire-port-btn:hover {
  background: #dc2626;
  border-color: #dc2626;
}

.delete-module-btn {
  margin-top: 12px;
  background: #ef4444;
  border-color: #ef4444;
  color: #fff;
}

.delete-module-btn:hover {
  background: #dc2626;
  border-color: #dc2626;
}

.label-btn {
  margin-top: 12px;
  background: #8b5cf6;
  border-color: #8b5cf6;
  color: #fff;
}

.label-btn:hover {
  background: #7c3aed;
  border-color: #7c3aed;
}

/* Label Modal */
.label-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
}

.label-modal {
  background: var(--side-detail-bg, #fff);
  border: 2px solid var(--side-detail-border, #ccc);
  border-radius: 14px;
  padding: 24px 28px;
  min-width: 280px;
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.25);
  animation: labelModalIn 0.2s ease-out;
}

@keyframes labelModalIn {
  from { opacity: 0; transform: scale(0.92); }
  to { opacity: 1; transform: scale(1); }
}

.label-modal h3 {
  margin: 0 0 14px 0;
  font-size: 17px;
  font-weight: 600;
  color: var(--side-title-color, #444);
}

.label-input {
  width: 100%;
  padding: 10px 12px;
  font-size: 15px;
  border: 2px solid var(--side-detail-border, #ccc);
  border-radius: 8px;
  background: var(--side-bg, #fff);
  color: var(--side-text-color, #333);
  outline: none;
  transition: border-color 0.2s ease;
  box-sizing: border-box;
}

.label-input:focus {
  border-color: #8b5cf6;
}

.label-modal-actions {
  display: flex;
  gap: 8px;
  margin-top: 16px;
}

.label-side-selector {
  margin-top: 14px;
}

.label-side-title {
  margin: 0 0 8px 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--side-title-color, #444);
}

.label-side-segmented {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding: 8px;
  border: 1px solid var(--side-detail-border, #ccc);
  border-radius: 10px;
  background: var(--side-bg, #fff);
}

.label-side-btn {
  all: unset;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  border: 1px solid var(--side-detail-border, #bbb);
  border-radius: 7px;
  font-size: 12px;
  font-weight: 600;
  color: var(--side-text-color, #444);
  background: var(--side-detail-bg, #f7f7f7);
  cursor: pointer;
  user-select: none;
  transition: all 0.15s ease;
}

.label-side-btn:hover:not(:disabled) {
  border-color: #8b5cf6;
  color: #6d28d9;
  background: rgba(139, 92, 246, 0.08);
}

.label-side-btn-active {
  border-color: #8b5cf6;
  color: #fff;
  background: #8b5cf6;
}

.label-side-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  border-style: dashed;
}

.label-save-btn {
  flex: 1;
  background: #8b5cf6;
  border-color: #8b5cf6;
  color: #fff;
  padding: 8px 14px;
  font-size: 14px;
}

.label-save-btn:hover {
  background: #7c3aed;
  border-color: #7c3aed;
}

.label-cancel-btn {
  flex: 1;
  padding: 8px 14px;
  font-size: 14px;
}

.label-remove-btn {
  background: #ef4444;
  border-color: #ef4444;
  color: #fff;
  padding: 8px 14px;
  font-size: 14px;
}

.label-remove-btn:hover {
  background: #dc2626;
  border-color: #dc2626;
}

.module-details h3 {
  font-size: 17px;
  font-weight: 600;
  color: var(--side-title-color);
  margin-bottom: 10px;
  border-bottom: 1px solid var(--side-detail-divider);
  padding-bottom: 6px;
}

.module-details p {
  font-size: 14px;
  color: var(--side-text-color);
  margin: 4px 0;
}

.module-details::-webkit-scrollbar {
  width: 6px;
}

.module-details::-webkit-scrollbar-thumb {
  background: rgba(153, 153, 153, 0.6);
  border-radius: 3px;
}

.module-details::-webkit-scrollbar-track {
  background: rgba(85, 85, 85, 0.3);
}


@media (max-width: 768px) {
  .module-details {
    right: 8px;
    width: 240px;
    max-height: 60vh;
    padding: 12px;
  }
  
  .close-btn {
    width: 24px;
    height: 24px;
    font-size: 18px;
  }
  
  button {
    padding: 8px 12px;
    font-size: 14px;
  }
}

@media (max-width: 480px) {
  .module-details {
    width: calc(100vw - 40px);
    right: 20px;
  }
}
</style>