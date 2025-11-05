<template>
    <div class="modules">
        <div
            v-for="(object, name) in moduleSvgs"
            :key="name"
            class="module-item"
            v-html="object.Graphic"
            draggable="true"
            @dragstart="onDragStart(name, $event)"
            :title="name"
        ></div>
    </div>
</template>

<script>
import { TRUTHTABLE, registerModuleUpdateCallback } from "../sim.js";

export default {
    name: "Modules",
    data() {
        return { moduleSvgs: { ...TRUTHTABLE } };
    },
    mounted() {
        registerModuleUpdateCallback(() => {
            this.refreshModules();
        });
    },
    methods: {
        onDragStart(name, event) {
            event.dataTransfer.setData("moduleName", name);
            const target = event.target.cloneNode(true);
            target.style.position = "absolute";
            document.body.appendChild(target);
            event.dataTransfer.setDragImage(target, 40, 30);
            setTimeout(() => document.body.removeChild(target), 0);
        },
        refreshModules() {
            this.moduleSvgs = { ...TRUTHTABLE };
        }
    }
};
</script>

<style scoped>
.module-item:hover { transform: scale(1.03); box-shadow: 0 4px 8px rgba(0,0,0,.08); }
.module-item svg { width: 80%; height: auto; pointer-events: all; }
.modules {
    background-color: #d5d5d5;
    height: 80%;
    width: 97%;
    margin: 10px;
    border: #bdbdbd 5px solid;
    border-radius: 10px;
    overflow: auto;
    white-space: nowrap;
}

.modules div {
    display: inline-block;
    background-color: #bdbdbd;
    text-align: center;
    text-decoration: none;
    height: 80%;
    width: 9%;
    border: 5px solid #777;
    margin: 5px;
    border-radius: 10px;
}
</style>