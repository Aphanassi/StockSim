<template>
  <div class="auth-card">
    <h2>{{ isRegister ? 'Create Trading Account' : 'Sign In' }}</h2>
    <form @submit.prevent="submitForm">
      <div v-if="isRegister" class="field">
        <label>Username</label>
        <input v-model="username" type="text" required />
      </div>
      <div class="field">
        <label>Email</label>
        <input v-model="email" type="email" required />
      </div>
      <div class="field">
        <label>Password</label>
        <input v-model="password" type="password" required />
      </div>
      <p v-if="error" class="error">{{ error }}</p>
      <button type="submit" class="btn-primary">
        {{ isRegister ? 'Register ($10,000 Virtual Cash)' : 'Login' }}
      </button>
    </form>
    <p class="toggle" @click="isRegister = !isRegister">
      {{ isRegister ? 'Already have an account? Sign In' : 'Need an account? Register' }}
    </p>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import axios from 'axios';

const emit = defineEmits(['auth-success']);
const router = useRouter();

const isRegister = ref(false);
const username = ref('');
const email = ref('');
const password = ref('');
const error = ref('');

async function submitForm() {
  error.value = '';
  try {
    const endpoint = isRegister.value ? '/auth/register' : '/auth/login';
    const payload = isRegister.value
      ? { username: username.value, email: email.value, password: password.value }
      : { email: email.value, password: password.value };

    await axios.post(endpoint, payload);
    emit('auth-success');
    router.push('/dashboard');
  } catch (err) {
    error.value = err.response?.data?.error || 'Authentication error';
  }
}
</script>

<style scoped>
.auth-card {
  max-width: 400px;
  margin: 4rem auto;
  background: #1e293b;
  padding: 2rem;
  border-radius: 10px;
}
.field {
  margin-bottom: 1rem;
  display: flex;
  flex-direction: column;
}
label {
  margin-bottom: 0.3rem;
  font-size: 0.9rem;
  color: #94a3b8;
}
input {
  padding: 0.6rem;
  border-radius: 6px;
  border: 1px solid #334155;
  background: #0f172a;
  color: white;
}
.btn-primary {
  width: 100%;
  padding: 0.75rem;
  background: #38bdf8;
  color: #0f172a;
  font-weight: 700;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  margin-top: 0.5rem;
}
.error {
  color: #f87171;
  font-size: 0.9rem;
}
.toggle {
  margin-top: 1rem;
  text-align: center;
  color: #38bdf8;
  cursor: pointer;
  font-size: 0.9rem;
}
</style>