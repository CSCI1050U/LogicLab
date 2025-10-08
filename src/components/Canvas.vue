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
            v-html="TRUTHTABLE[module.Truth]?.Graphic"
            @pointerdown="startMove(key, $event)"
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