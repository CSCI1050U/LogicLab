<template>
    <link rel="stylesheet" href="styles.css">
    <div class="sidebar">
        <button @click="saveData">Export Data</button>
    </div>
</template>

<script>
    import { exportData } from '../sim.js'

    export default {
        name: 'Sidebar',
        methods: {
            saveData() {
                exportData();
            }
        }
    }
</script>