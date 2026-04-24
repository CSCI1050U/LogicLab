<!-- File for the create module popup window -->
<template>
  <div v-if="isVisible" class="create-modal-overlay">
    <div class="create-modal">
      <button class="close-btn" @click="cancel">×</button>
      
      <div class="modal-content">
        <h3>{{ modalTitle }}</h3>
        
        <div class="input-group">
          <label for="module-name">Module Name:</label>
          <input
            id="module-name"
            v-model="moduleName"
            type="text"
            placeholder="Enter module name"
            class="name-input"
            @keyup.enter="submit"
            @keyup.escape="cancel"
            ref="nameInput"
          />
        </div>
        
        <div class="input-group">
          <label>Module Color:</label>
          <div class="color-grid">
            <div
              v-for="color in colorOptions"
              :key="color.name"
              class="color-option"
              :class="{ active: selectedColor === color.value }"
              :style="{ backgroundColor: color.value }"
              @click="selectedColor = color.value"
              :title="color.name"
            ></div>
          </div>
        </div>
        
        <div class="button-group">
          <button class="cancel-btn" @click="cancel">Cancel</button>
          <button class="create-btn" @click="submit" :disabled="!canCreate">{{ submitLabel }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'Create',
  props: {
    isVisible: {
      type: Boolean,
      default: false
    },
    mode: {
      type: String,
      default: 'create'
    },
    initialModuleName: {
      type: String,
      default: ''
    },
    initialModuleColor: {
      type: String,
      default: '#455a64'
    }
  },
  data() {
    // Mabye one day add full color picker??
    return {
      moduleName: '',
      selectedColor: '#455a64',
      colorOptions: [
        { name: 'Dark Blue Gray', value: '#455a64' },
        { name: 'Blue', value: '#1e88e5' },
        { name: 'Green', value: '#388e3c' },
        { name: 'Orange', value: '#f57c00' },
        { name: 'Purple', value: '#6a1b9a' },
        { name: 'Red', value: '#d32f2f' },
        { name: 'Teal', value: '#00796b' },
        { name: 'Amber', value: '#fbc02d' },
        { name: 'Pink', value: '#ad1457' },
        { name: 'Indigo', value: '#303f9f' },
        { name: 'Brown', value: '#5d4037' },
        { name: 'Gray', value: '#616161' }
      ]
    };
  },
  computed: {
    canCreate() {
      return this.moduleName.trim().length > 0;
    },
    isEditMode() {
      return this.mode === 'edit';
    },
    modalTitle() {
      return this.isEditMode ? 'Edit Module' : 'Create New Module';
    },
    submitLabel() {
      return this.isEditMode ? 'Update' : 'Create';
    }
  },
  watch: {
    isVisible(newValue) {
      if (newValue) {
        this.initializeFields();
        this.$nextTick(() => {
          if (this.$refs.nameInput) {
            this.$refs.nameInput.focus();
            this.$refs.nameInput.select();
          }
        });
      } else {
        this.resetFields();
      }
    }
  },
  methods: {
    initializeFields() {
      this.moduleName = (this.initialModuleName || '').trim();
      this.selectedColor = this.initialModuleColor || '#455a64';
    },

    resetFields() {
      this.moduleName = '';
      this.selectedColor = '#455a64';
    },

    cancel() {
      this.$emit('cancel');
    },
    
    submit() {
      if (this.canCreate) {
        this.$emit('submit', {
          name: this.moduleName.trim(),
          color: this.selectedColor
        });
      }
    }
  }
};
</script>

<!-- CSS created with help from Github-Copilot-->
<style scoped>
.create-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  width: 100vw;
  height: 100vh;
  background: var(--modal-overlay);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  backdrop-filter: blur(3px);
  padding: 20px;
  box-sizing: border-box;
}

.create-modal {
  background: var(--modal-bg);
  backdrop-filter: blur(10px);
  border: 2px solid var(--modal-border);
  border-radius: 16px;
  padding: 24px;
  width: 350px;
  max-width: calc(100vw - 40px);
  max-height: calc(100vh - 40px);
  box-shadow: 0 20px 40px rgba(0, 0, 0, 0.25);
  position: relative;
  animation: modalAppear 0.3s ease-out;
  margin: auto;
  overflow-y: auto;
}

@keyframes modalAppear {
  from {
    opacity: 0;
    transform: scale(0.9) translateY(-20px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

.close-btn {
  position: absolute;
  top: 12px;
  right: 16px;
  background: none;
  border: none;
  font-size: 24px;
  font-weight: bold;
  color: var(--modal-close-color);
  cursor: pointer;
  padding: 4px;
  line-height: 1;
  transition: color 0.2s ease;
}

.close-btn:hover {
  color: #d32f2f;
}

.modal-content h3 {
  margin: 0 0 20px 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--modal-title-color);
  text-align: center;
}

.input-group {
  margin-bottom: 20px;
}

.input-group label {
  display: block;
  margin-bottom: 8px;
  font-weight: 500;
  color: var(--modal-label-color);
  font-size: 14px;
}

.name-input {
  width: 100%;
  padding: 12px 16px;
  border: 2px solid var(--modal-input-border);
  border-radius: 8px;
  font-size: 14px;
  background: var(--modal-input-bg);
  color: var(--modal-input-color);
  transition: all 0.2s ease;
  box-sizing: border-box;
}

.name-input:focus {
  outline: none;
  border-color: #3b82f6;
  background: var(--modal-input-bg);
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
}

.color-grid {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 8px;
  margin-top: 8px;
}

.color-option {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  cursor: pointer;
  border: 3px solid transparent;
  transition: all 0.2s ease;
  position: relative;
}

.color-option:hover {
  transform: scale(1.1);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
}

.color-option.active {
  border-color: #333;
  box-shadow: 0 0 0 2px #fff, 0 0 0 4px #333;
}

.button-group {
  display: flex;
  gap: 12px;
  margin-top: 24px;
}

.cancel-btn,
.create-btn {
  flex: 1;
  padding: 12px 20px;
  font-size: 14px;
  font-weight: 600;
  border: 2px solid;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.cancel-btn {
  background: var(--modal-cancel-bg);
  border-color: var(--modal-cancel-border);
  color: var(--modal-cancel-color);
}

.cancel-btn:hover {
  background: var(--mod-item-hover-bg, rgba(248, 250, 252, 0.98));
  border-color: #64748b;
  color: var(--ctrl-btn-hover-color, #475569);
}

.create-btn {
  background: #3b82f6;
  border-color: #3b82f6;
  color: white;
}

.create-btn:hover:not(:disabled) {
  background: #1d4ed8;
  border-color: #1d4ed8;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.3);
}

.create-btn:disabled {
  background: #94a3b8;
  border-color: #94a3b8;
  cursor: not-allowed;
  opacity: 0.6;
}

.create-btn:active:not(:disabled) {
  transform: translateY(0);
}

/* Ensure the modal stays on top and is properly centered */
.create-modal-overlay * {
  box-sizing: border-box;
}

/* Mobile responsive */
@media (max-width: 480px) {
  .create-modal-overlay {
    padding: 10px;
  }
  
  .create-modal {
    width: 100%;
    max-width: calc(100vw - 20px);
    padding: 20px;
  }
  
  .color-grid {
    grid-template-columns: repeat(4, 1fr);
  }
  
  .color-option {
    width: 32px;
    height: 32px;
  }
}
</style>