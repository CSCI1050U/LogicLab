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

    <!-- Reset Zoom Button -->
    <button 
      @click="resetZoom" 
      class="reset-zoom-btn"
      title="Reset Zoom & Pan"
    >
      ⌂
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
  resetView
} from '../sim.js';

export default {
  name: 'Control',
  data() {
    return {
      currentSpeed: 2, // Default to 1x speed (index 2)
      isRunning: false,
      speedMultipliers: [0.25, 0.5, 1, 2, 4], // Speed multipliers: 0.25x, 0.5x, 1x, 2x, 4x
      zoomUpdateTrigger: 0 // Used to force reactivity updates
    };
  },
  computed: {
    zoomPercentage() {
      // Access the trigger to make this reactive
      this.zoomUpdateTrigger;
      return getZoomPercentage();
    },
    canZoomInCanvas() {
      // Access the trigger to make this reactive
      this.zoomUpdateTrigger;
      return canZoomIn();
    },
    canZoomOutCanvas() {
      // Access the trigger to make this reactive
      this.zoomUpdateTrigger;
      return canZoomOut();
    }
  },
  mounted() {
    // Set initial speed
    setSimulationSpeed(this.currentSpeed);
    // Check initial simulation state
    this.isRunning = getSimulationState();
  },
  watch: {
    // Watch for changes in zoom state and force update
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
      // Automatically pause when stepping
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
      this.zoomUpdateTrigger++; // Trigger reactivity
    },

    zoomOutCanvas() {
      zoomOut();
      this.zoomUpdateTrigger++; // Trigger reactivity
    },

    resetZoom() {
      resetView();
      this.zoomUpdateTrigger++; // Trigger reactivity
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
  background:  rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(2px);
  border: 1px solid rgba(226, 232, 240, 0.8);
  border-radius: 16px;
  padding: 8px 16px;
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.12);
  z-index: 1000;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 390px;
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
  background:   rgba(255, 255, 255, 0.9);
  border: 2px solid #e1e5e9;
  color: #4a5568;
  font-size: 16px;
  font-weight: bold;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.speed-control-btn:hover:not(:disabled) {
  background: #f8f9fa;
  border-color: #cbd5e0;
  color: #2d3748;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}


.play-pause-btn {
  width: 48px;
  height: 32px;
  background: linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%);
  border: 2px solid #e1e5e9;
  color: #4a5568;
  font-size: 16px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.play-pause-btn:hover {
  background: linear-gradient(135deg, #ffffff 0%, #edf2f7 100%);
  border-color: #cbd5e0;
  color: #2d3748;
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
  background: linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%);
  border: 2px solid #e1e5e9;
  color: #4a5568;
  font-size: 14px;
  font-weight: bold;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.step-btn:hover {
  background: linear-gradient(135deg, #ffffff 0%, #edf2f7 100%);
  border-color: #cbd5e0;
  color: #2d3748;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}


.speed-display {
  min-width: 40px;
  height: 32px;
  background-color: #f8f8f8;
  border: 1px solid #d0d0d0;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: #333;
}

/* Zoom Controls Styles */
.control-separator {
  width: 1px;
  height: 24px;
  background-color: #e1e5e9;
  margin: 0 4px;
}

.zoom-control-btn {
  width: 32px;
  height: 32px;
  background: rgba(255, 255, 255, 0.9);
  border: 2px solid #e1e5e9;
  color: #4a5568;
  font-size: 18px;
  font-weight: bold;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.zoom-control-btn:hover:not(:disabled) {
  background: #f8f9fa;
  border-color: #cbd5e0;
  color: #2d3748;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.zoom-display {
  min-width: 45px;
  height: 32px;
  background-color: #f8f8f8;
  border: 1px solid #d0d0d0;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
  color: #333;
}

.reset-zoom-btn {
  width: 32px;
  height: 32px;
  background: linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%);
  border: 2px solid #e1e5e9;
  color: #4a5568;
  font-size: 14px;
  font-weight: bold;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.reset-zoom-btn:hover {
  background: linear-gradient(135deg, #ffffff 0%, #edf2f7 100%);
  border-color: #cbd5e0;
  color: #2d3748;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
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
  .zoom-control-btn,
  .reset-zoom-btn {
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