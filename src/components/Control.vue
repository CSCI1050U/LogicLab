<template>
  <div class="control-panel">
    <!-- Speed Decrease Button -->
    <button 
      @click="decreaseSpeed" 
      :disabled="currentSpeed <= 0"
      class="speed-control-btn"
      title="Decrease Speed"
    >
      &lt;
    </button>

    <!-- Play/Pause Toggle Button -->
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

    <!-- Step Forward Button -->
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

    <!-- Zoom Controls Separator -->
    <div class="control-separator"></div>

    <!-- Zoom Out Button -->
    <button 
      @click="zoomOutCanvas" 
      :disabled="!canZoomOutCanvas"
      class="zoom-control-btn"
      title="Zoom Out"
    >
      −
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
  refreshCanvas,
  zoomIn,
  zoomOut,
  getZoomPercentage,
  canZoomIn,
  canZoomOut,
  registerViewUpdateCallback,
  getAllTabs,
  registerTabUpdateCallback
} from '../sim.js';

export default {
  name: 'Control',
  data() {
    return {
      currentSpeed: 2,
      isRunning: false,
      speedMultipliers: [0.25, 0.5, 1, 2, 4], // Speed multipliers: 0.25x, 0.5x, 1x, 2x, 4x
      zoomUpdateTrigger: 0,
      isEditTabActive: false
    };
  },
  computed: {
    zoomPercentage() {
      this.zoomUpdateTrigger;
      return getZoomPercentage();
    },
    canZoomInCanvas() {
      this.zoomUpdateTrigger;
      return canZoomIn();
    },
    canZoomOutCanvas() {
      this.zoomUpdateTrigger;
      return canZoomOut();
    }
  },
  mounted() {
    setSimulationSpeed(this.currentSpeed);
    this.isRunning = getSimulationState();
    registerViewUpdateCallback(() => {
      this.zoomUpdateTrigger++;
    });
    registerTabUpdateCallback(() => {
      this.updateActiveTabState();
    });
    this.updateActiveTabState();
  },
  watch: {
    '$options.computed.zoomPercentage'() {
      this.$forceUpdate();
    }
  },
  methods: {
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
      refreshCanvas();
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
      this.zoomUpdateTrigger++;
    },

    zoomOutCanvas() {
      zoomOut();
      this.zoomUpdateTrigger++;
    },

    updateActiveTabState() {
      const activeTab = getAllTabs().find(tab => tab.isActive);
      this.isEditTabActive = !!activeTab?.isEditTab;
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

.control-panel {
  position: absolute;
  top: 48px;
  left: 50%;
  transform: translateX(-50%);
  background: var(--ctrl-bg);
  backdrop-filter: blur(2px);
  border: 1px solid var(--ctrl-border);
  border-radius: 16px;
  padding: 8px 16px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 500px;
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
  width: 32px;
  height: 32px;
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
  width: 48px;
  height: 32px;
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
  width: 40px;
  height: 32px;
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
  min-width: 40px;
  height: 32px;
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
  width: 32px;
  height: 32px;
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
  min-width: 45px;
  height: 32px;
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

.create-module-btn {
  height: 32px;
  padding: 0 16px;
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