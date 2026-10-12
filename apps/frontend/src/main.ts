import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { router } from './router'
import { createHead } from '@unhead/vue/client'

createApp(App).use(router).use(createHead()).mount('#app')
