<template>
  <div class="control-panel">
    <!-- Decrease Button -->
    <button 
      @click="decreaseSpeed" 
      :disabled="currentSpeed <= 0"
      class="speed-control-btn"
      title="Decrease Speed"
    >
      &lt;
    </button>

    <!-- Play/Pause Toggle Button NOTE: maybe find a better icon-->
    <button 
      @click="togglePlayPause"
      :class="{ active: isRunning }"
      class="play-pause-btn"
      :title="isRunning ? 'Pause Simulation' : 'Start Simulation'"
    >
      {{ isRunning ? '⏸' : '▶' }} 
    </button>

    <!-- Speed Increase Button -->
    <button 
      @click="increaseSpeed" 
      :disabled="currentSpeed >= speedMultipliers.length - 1"
      class="speed-control-btn"
      title="Increase Speed"
    >
      &gt;
    </button>

    <!-- Step Button -->
    <button 
      @click="stepSimulation" 
      class="step-btn"
      title="Step Forward"
    >
      &gt;&gt;
    </button>

    <!-- Speed Display -->
    <div class="speed-display">
      {{ speedMultipliers[currentSpeed] }}x
    </div>

    <div class="control-separator"></div>

    <!-- Zoom Out Button -->
    <button 
      @click="zoomOutCanvas" 
      :disabled="!canZoomOutCanvas"
      class="zoom-control-btn"
      title="Zoom Out"
    >
      -
    </button>

    <!-- Zoom Display -->
    <div class="zoom-display">
      {{ zoomPercentage }}%
    </div>

    <!-- Zoom In Button -->
    <button 
      @click="zoomInCanvas" 
      :disabled="!canZoomInCanvas"
      class="zoom-control-btn"
      title="Zoom In"
    >
      +
    </button>

    <div class="control-separator"></div>

    <!-- Undo / Redo -->
    <button
      @click="undoChange"
      :disabled="!canUndoChange"
      class="history-btn"
      title="Undo (Ctrl+Z)"
    >
      &#8630;
    </button>

    <button
      @click="redoChange"
      :disabled="!canRedoChange"
      class="history-btn"
      title="Redo (Ctrl+Shift+Z)"
    >
      &#8631;
    </button>

    <!-- Create Module Button Separator -->
    <div class="control-separator"></div>

    <!-- Create Module Button -->
    <button 
      @click="showCreateModal"
      class="create-module-btn"
      :title="isEditTabActive ? 'Edit Module Name and Color' : 'Create Custom Module'"
    >
      {{ isEditTabActive ? 'Edit Name' : 'Create Module' }}
    </button>
  </div>
</template>

<script>
import { 
  startSimulationLoop,
  stopSimulationLoop,
  stepSimulation,
  setSimulationSpeed,
  getSimulationState,
  zoomIn,
  zoomOut,
  getZoomPercentage,
  canZoomIn,
  canZoomOut,
  getAllTabs,
  undo,
  redo,
  canUndo,
  canRedo,
} from '../sim.js';

export default {
  name: 'Control',
  data() {
    return {
      currentSpeed: 2,
      isRunning: false,
      speedMultipliers: [0.25, 0.5, 1, 2, 4], // Speed multipliers: 0.25x, 0.5x, 1x, 2x, 4x
    };
  },
  computed: {
    /*
     * These read the view and the tabs straight from the engine. Both are
     * reactive, so there is nothing to nudge: changing the zoom redraws the
     * readout, and switching tabs redraws the save controls.
     */
    zoomPercentage() {
      return getZoomPercentage();
    },
    canZoomInCanvas() {
      return canZoomIn();
    },
    // Both read a reactive count of what is on the two stacks, so the
    // buttons grey out and come back on their own as the circuit changes.
    canUndoChange() {
      return canUndo();
    },
    canRedoChange() {
      return canRedo();
    },
    canZoomOutCanvas() {
      return canZoomOut();
    },
    isEditTabActive() {
      return !!getAllTabs().find((tab) => tab.isActive)?.isEditTab;
    }
  },
  mounted() {
    setSimulationSpeed(this.currentSpeed);
    this.isRunning = getSimulationState();
  },
  methods: {
    undoChange() {
      undo();
    },

    redoChange() {
      redo();
    },

    togglePlayPause() {
      if (this.isRunning) {
        this.pauseSimulation();
      } else {
        this.startSimulation();
      }
    },

    startSimulation() {
      startSimulationLoop();
      this.isRunning = true;
    },

    pauseSimulation() {
      stopSimulationLoop();
      this.isRunning = false;
    },

    stepSimulation() {
      if (this.isRunning) {
        this.pauseSimulation();
      }
      stepSimulation();
    },

    decreaseSpeed() {
      if (this.currentSpeed > 0) {
        this.currentSpeed--;
        this.updateSpeed();
      }
    },

    increaseSpeed() {
      if (this.currentSpeed < this.speedMultipliers.length - 1) {
        this.currentSpeed++;
        this.updateSpeed();
      }
    },

    updateSpeed() {
      setSimulationSpeed(this.currentSpeed);
    },

    zoomInCanvas() {
      zoomIn();
    },

    zoomOutCanvas() {
      zoomOut();
    },

    showCreateModal() {
      this.$emit('showCreateModal', {
        mode: this.isEditTabActive ? 'edit' : 'create'
      });
    }
  }
};
</script>

<style scoped>

/* A row in the tab bar. It used to be a panel floating over the canvas,
   which covered the top of every circuit and had to be worked around. */
.control-panel {
  display: flex;
  align-items: center;
  justify-content: center;
  /* On a narrow window the controls take a second row of their own rather
     than being squeezed or scrolled out of reach. */
  flex-wrap: wrap;
  gap: 6px;
  row-gap: 4px;
}

button {
  border: none;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}

button:hover {
  transform: translateY(-1px);
}

button:active {
  transform: scale(0.95);
}

button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none;
}

button:disabled:hover {
  transform: none;
}

.speed-control-btn {
  width: 28px;
  height: 28px;
  background: var(--ctrl-btn-bg);
  border: 2px solid var(--ctrl-btn-border);
  color: var(--ctrl-btn-color);
  font-size: 16px;
  font-weight: bold;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.speed-control-btn:hover:not(:disabled) {
  background: var(--ctrl-btn-hover-bg);
  border-color: var(--ctrl-btn-hover-border);
  color: var(--ctrl-btn-hover-color);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.play-pause-btn {
  width: 42px;
  height: 28px;
  background: var(--ctrl-btn-bg);
  border: 2px solid var(--ctrl-btn-border);
  color: var(--ctrl-btn-color);
  font-size: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.play-pause-btn:hover {
  background: var(--ctrl-btn-hover-bg);
  border-color: var(--ctrl-btn-hover-border);
  color: var(--ctrl-btn-hover-color);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.play-pause-btn.active {
  background: linear-gradient(135deg, #4caf50 0%, #45a049 100%);
  border-color: #4caf50;
  color: white;
  box-shadow: 0 4px 16px rgba(76, 175, 80, 0.3);
}

.step-btn {
  width: 34px;
  height: 28px;
  background: var(--ctrl-btn-bg);
  border: 2px solid var(--ctrl-btn-border);
  color: var(--ctrl-btn-color);
  font-size: 14px;
  font-weight: bold;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.step-btn:hover {
  background: var(--ctrl-btn-hover-bg);
  border-color: var(--ctrl-btn-hover-border);
  color: var(--ctrl-btn-hover-color);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.speed-display {
  min-width: 34px;
  height: 28px;
  background-color: var(--ctrl-display-bg);
  border: 1px solid var(--ctrl-display-border);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: var(--ctrl-display-color);
}

/* Zoom Controls Styles */
.control-separator {
  width: 1px;
  height: 24px;
  background-color: var(--ctrl-separator);
  margin: 0 4px;
}

.zoom-control-btn {
  width: 28px;
  height: 28px;
  background: var(--ctrl-btn-bg);
  border: 2px solid var(--ctrl-btn-border);
  color: var(--ctrl-btn-color);
  font-size: 18px;
  font-weight: bold;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.zoom-control-btn:hover:not(:disabled) {
  background: var(--ctrl-btn-hover-bg);
  border-color: var(--ctrl-btn-hover-border);
  color: var(--ctrl-btn-hover-color);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.zoom-display {
  min-width: 42px;
  height: 28px;
  background-color: var(--ctrl-display-bg);
  border: 1px solid var(--ctrl-display-border);
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  color: var(--ctrl-display-color);
}

/* Beside the zoom controls, and the same size as them. */
.history-btn {
  width: 28px;
  height: 28px;
  background: var(--ctrl-btn-bg);
  border: 2px solid var(--ctrl-btn-border);
  color: var(--ctrl-btn-color);
  font-size: 18px;
  font-weight: bold;
  line-height: 1;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.history-btn:hover:not(:disabled) {
  background: var(--ctrl-btn-hover-bg);
  border-color: var(--ctrl-btn-hover-border);
  color: var(--ctrl-btn-hover-color);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.create-module-btn {
  height: 28px;
  padding: 0 12px;
  background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
  border: 2px solid #3b82f6;
  color: white;
  font-size: 12px;
  font-weight: bold;
  box-shadow: 0 2px 8px rgba(59, 130, 246, 0.3);
  white-space: nowrap;
}

.create-module-btn:hover {
  background: linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%);
  border-color: #2563eb;
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.4);
}

@media (max-width: 768px) {
  .control-panel {
    gap: 6px;
    padding: 6px 12px;
    min-width: 340px;
  }
  
  .speed-control-btn,
  .play-pause-btn,
  .step-btn,
  .zoom-control-btn {
    height: 28px;
  }
  
  .play-pause-btn {
    width: 40px;
  }
  
  .step-btn {
    width: 36px;
  }
  
  .speed-control-btn,
  .zoom-control-btn {
    width: 28px;
    font-size: 14px;
  }
  
  .speed-display,
  .zoom-display {
    height: 28px;
    min-width: 36px;
    font-size: 11px;
  }
  
  .control-separator {
    height: 20px;
  }
}
</style>