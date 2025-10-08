<template>
    <div
        class="canvas"
        ref="canvas"
        @dragover.prevent
        @drop="handleDrop"
    >
        <!-- module div generated with help from GPT-5 -->
        <div
            v-for="(module, key) in SYSTEM"
            :key="key"
            class="module"
            :style="{
                left: module.Position.x + 'px',
                top: module.Position.y + 'px'
            }"
            v-html="getModuleGraphic(module)"
            @pointerdown="startMove(key, $event)"
            @click="moduleSelected(key, $event)"
        ></div>
    </div>
</template>

<script>
import { SYSTEM, addModuleInstance, updateModulePosition, TRUTHTABLE } from "../sim.js";
import { ref } from 'vue';

export default {
    name: 'CanvasArea',
    data() {
        return {
            SYSTEM,
            TRUTHTABLE,
            activeKey: null,
            offset: { x: 0, y: 0 }
        };
    },
    methods: {
        // function generated with help from GPT-5
        handleDrop(e) {
            const moduleName = e.dataTransfer.getData('moduleName');
            if (!moduleName) return;

            const rect = this.$refs.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            addModuleInstance(moduleName, x, y);
            this.$forceUpdate();
        },

        startMove(key, e) {
            e.preventDefault();

            const rect = this.$refs.canvas.getBoundingClientRect();
            const module = this.SYSTEM[key];

            this.activeKey = key;
            this.offset.x = e.clientX - rect.left - module.Position.x;
            this.offset.y = e.clientY - rect.top - module.Position.y;

            window.addEventListener('pointermove', this.moveModule);
            window.addEventListener('pointerup', this.stopMove);
        },

        moveModule(e) {
            if (!this.activeKey) return;

            const rect = this.$refs.canvas.getBoundingClientRect();
            const x = e.clientX - rect.left - this.offset.x;
            const y = e.clientY - rect.top - this.offset.y;

            updateModulePosition(this.activeKey, x, y);
            this.$forceUpdate();
        },

        stopMove() {
            this.activeKey = null;
            window.removeEventListener('pointermove', this.moveModule);
            window.removeEventListener('pointerup', this.stopMove);
        },
        moduleSelected(key, e) {
            const module = this.SYSTEM[key];
            if (module.Truth === "IN") {
            module.State = module.State === 1 ? 0 : 1;
            this.$forceUpdate();
            }
        },

        getModuleGraphic(module) {
            let svg = this.TRUTHTABLE[module.Truth]?.Graphic || "";

            if (module.Truth === "IN") {
            const fillColor = module.State === 1 ? "#4caf50" : "#9e9e9e"; // green = ON, gray = OFF
            svg = `
                <svg viewBox="-10 -8 100 60" xmlns="http://www.w3.org/2000/svg">
                <rect x="18" y="10" width="40" height="40" fill="${fillColor}" stroke="#686868ff" stroke-width="2" rx="4" ry="4"/>
                </svg>
            `;
            }

            return svg;
        }
    }
};
</script>

<style scoped>
.canvas {
    position: relative;
    width: 99%;
    height: 96%;
    border: 2px dashed #aaa;
    background: #fafafa;
    overflow: hidden;
    margin: 10px;
}

.module {
    position: absolute;
    cursor: move;
    width: 100px;
    height: 60px;
    user-select: none;
}
</style>