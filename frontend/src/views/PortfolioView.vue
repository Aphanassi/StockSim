<template>
  <div class="portfolio-container">
    <div class="card">
      <h3>Current Holdings</h3>
      <table v-if="holdings.length">
        <thead>
          <tr>
            <th>Ticker</th>
            <th>Shares</th>
            <th>Avg Buy Price</th>
            <th>Current Price</th>
            <th>Unrealized P&L</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in holdings" :key="item.asset_id">
            <td><strong>{{ item.ticker_symbol }}</strong></td>
            <td>{{ item.quantity }}</td>
            <td>${{ item.avg_buy_price.toFixed(2) }}</td>
            <td>${{ item.current_price.toFixed(2) }}</td>
            <td :class="pnl(item) >= 0 ? 'profit' : 'loss'">
              {{ pnl(item) >= 0 ? '+' : '' }}${{ pnl(item).toFixed(2) }}
            </td>
          </tr>
        </tbody>
      </table>
      <p v-else class="empty">No active positions in your portfolio.</p>
    </div>

    <div class="card">
      <h3>Order History</h3>
      <table v-if="transactions.length">
        <thead>
          <tr>
            <th>Date</th>
            <th>Type</th>
            <th>Ticker</th>
            <th>Quantity</th>
            <th>Execution Price</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="tx in transactions" :key="tx.id">
            <td>{{ new Date(tx.created_at).toLocaleString() }}</td>
            <td :class="tx.type === 'BUY' ? 'profit' : 'loss'"><strong>{{ tx.type }}</strong></td>
            <td>{{ tx.ticker_symbol }}</td>
            <td>{{ tx.quantity }}</td>
            <td>${{ tx.price_per_unit.toFixed(2) }}</td>
          </tr>
        </tbody>
      </table>
      <p v-else class="empty">No transactions executed yet.</p>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import axios from 'axios';

const holdings = ref([]);
const transactions = ref([]);

function pnl(item) {
  return (item.current_price - item.avg_buy_price) * item.quantity;
}

onMounted(async () => {
  const res = await axios.get('/trades/portfolio');
  holdings.value = res.data.holdings;
  transactions.value = res.data.transactions;
});
</script>

<style scoped>
.portfolio-container {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
.card {
  background: #1e293b;
  padding: 1.5rem;
  border-radius: 10px;
}
table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 1rem;
}
th, td {
  text-align: left;
  padding: 0.75rem;
  border-bottom: 1px solid #334155;
}
th {
  color: #94a3b8;
  font-size: 0.85rem;
}
.profit {
  color: #4ade80;
}
.loss {
  color: #f87171;
}
.empty {
  color: #94a3b8;
}
</style>