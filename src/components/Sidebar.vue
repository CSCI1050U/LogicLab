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

<style scoped>
    .sidebar {
        background-color: #d5d5d5;
        height: 98%;
        width: 98%;
        margin: 15px;
        border: #bdbdbd 5px solid;
        border-radius: 10px;
        display: flex;
        justify-content: center;
        align-items: flex-start;
    }

    button {
        padding: 10px 20px;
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