<template>
  <div class="app-container">
    <nav class="navbar">
      <div class="brand">StockSim Live</div>
      <div class="nav-links" v-if="user">
        <router-link to="/dashboard">Live Market</router-link>
        <router-link to="/portfolio">Portfolio & Orders</router-link>
        <span class="balance">Cash: ${{ user.virtual_balance.toFixed(2) }}</span>
        <button @click="logout" class="btn-logout">Logout</button>
      </div>
    </nav>
    <main class="main-content">
      <router-view @auth-success="fetchUser" @balance-updated="fetchUser" />
    </main>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import axios from 'axios';

const router = useRouter();
const user = ref(null);

async function fetchUser() {
  try {
    const res = await axios.get('/auth/me');
    user.value = res.data;
  } catch {
    user.value = null;
    router.push('/login');
  }
}

async function logout() {
  await axios.post('/auth/logout');
  user.value = null;
  router.push('/login');
}

onMounted(fetchUser);
</script>

<style>
body {
  margin: 0;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background-color: #0f172a;
  color: #f8fafc;
}
.navbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 1rem 2rem;
  background-color: #1e293b;
  border-bottom: 1px solid #334155;
}
.brand {
  font-size: 1.25rem;
  font-weight: 700;
  color: #38bdf8;
}
.nav-links {
  display: flex;
  align-items: center;
  gap: 1.5rem;
}
.nav-links a {
  color: #cbd5e1;
  text-decoration: none;
  font-weight: 500;
}
.nav-links a.router-link-active {
  color: #38bdf8;
}
.balance {
  background: #0f172a;
  padding: 0.4rem 0.8rem;
  border-radius: 6px;
  color: #4ade80;
  font-weight: 600;
}
.btn-logout {
  background: #ef4444;
  color: white;
  border: none;
  padding: 0.4rem 0.8rem;
  border-radius: 6px;
  cursor: pointer;
}
.main-content {
  max-width: 1100px;
  margin: 2rem auto;
  padding: 0 1rem;
}
</style>