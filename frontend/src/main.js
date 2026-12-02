import { createApp } from 'vue';
import axios from 'axios';
import App from './App.vue';
import router from './router';

axios.defaults.baseURL = 'http://localhost:3000/api';
axios.defaults.withCredentials = true;

createApp(App).use(router).mount('#app');