<template>
    <link rel="stylesheet" href="styles.css">
    <div class="sidebar">
        <button @click="saveData">Export Data</button>
        <input type="file" ref="fileInput" style="display: none"@change="handleFileSelect"/>
        <button @click="triggerFileInput">Import File</button>
        <button @click="simulateButtonClicked">Simulate</button>
        <button @click="createModule">Create Module</button>
        
         <div v-if="selectedModule" class="module-details">
            <h3>Module Details</h3>
            <p><strong>Type:</strong> {{ selectedModule.Truth }}</p>
            <p><strong>State:</strong> {{ selectedModule.State }}</p>

            <button
                v-if="selectedModule.Truth === 'IN'"
                @click="toggleInputState"
            >
                Toggle Input
            </button>
            </div>

            <div v-else>
            <p>No module selected.</p>
        </div>

    </div>
</template>

<script>
    import { SYSTEM, exportData, importData, simulate, createModule, refreshCanvas } from '../sim.js'

    export default {
        name: 'Sidebar',
        data() {
            return {
            selectedModule: null,
            };
        },
        methods: {
            
            displayModuleDetails(key) {
            const module = SYSTEM[key];
            if (module) {
                this.selectedModule = module;
            } else {
                this.selectedModule = null;
            }
            this.$forceUpdate(); 
            },

            toggleInputState() {
            if (this.selectedModule && this.selectedModule.Truth === "IN") {
                this.selectedModule.State = this.selectedModule.State === 1 ? 0 : 1;
                refreshCanvas();
                this.$forceUpdate();
            }
            },

            saveData() {
                exportData();
            },

            handleFileSelect(event) {
                const file = event.target.files[0];
                if (file) {
                    importData(file);
                }
            },

            triggerFileInput() {
                this.$refs.fileInput.click();
            },

            simulateButtonClicked() {
                simulate();
                refreshCanvas();
            },

            createModule() {
                createModule("Module");
                refreshCanvas();
            },
        },
    };
</script>

<style scoped>
    .sidebar {
        flex-direction: column;
        background-color: #d5d5d5;
        height: 96.5%;
        width: 85%;
        border: #bdbdbd 5px solid;
        border-radius: 10px;
        margin: 10px;
        display: flex;
        padding: 10px;
        
    }

    button {
        padding: 10px 15px;
        font-size: 16px;
        background-color: #bbbbbb;
        color: white;
        border: none;
        border-radius: 5px;
        cursor: pointer;
        margin-top: 20px;
    }

    button:hover {
        background-color: #707070;
    }
</style>