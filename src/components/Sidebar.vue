<template>
    <link rel="stylesheet" href="styles.css">
    <div class="sidebar">
        <button @click="saveData">Export Data</button>
        <input type="file" ref="fileInput" style="display: none"@change="handleFileSelect"/>
        <button @click="triggerFileInput">Import File</button>
        <button @click="simulateButtonClicked">Simulate</button>
        <button @click="createModule">Create Module</button>
    </div>
</template>

<script>
    import { exportData, importData, simulate, createModule } from '../sim.js'

    export default {
        name: 'Sidebar',
        methods: {
            saveData() {
                exportData();
            },
            handleFileSelect(event) {
                const file = event.target.files[0]
                if (file) {
                    importData(file)
                    this.$emit('dataImported', importedData);
                }
            },
            triggerFileInput() {
                this.$refs.fileInput.click()
            },
            simulateButtonClicked() {
                simulate();
            },
            createModule() {
                createModule();
                this.$emit('createModule');
            }
        }
    }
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