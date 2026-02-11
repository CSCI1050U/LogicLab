import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { loadFromLocalStorage } from './sim.js'

// Load saved data from localStorage before mounting the app
loadFromLocalStorage();

createApp(App).mount('#app')