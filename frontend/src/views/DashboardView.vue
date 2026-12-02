<template>
  <div class="dashboard-grid">
    <!-- Left Column: Live Market Watchlist -->
    <div class="card">
      <h3>Live Market Watchlist</h3>
      <div
        v-for="asset in assets"
        :key="asset.id"
        :class="['asset-row', { active: selectedAsset?.id === asset.id }]"
        @click="selectAsset(asset)"
      >
        <div>
          <strong>{{ asset.ticker_symbol }}</strong>
          <div class="company">{{ asset.company_name }}</div>
          <div class="owned-tag">Owned: {{ ownedShares(asset.id) }}</div>
          <div
            v-if="ownedShares(asset.id) > 0"
            :class="['pnl-tag', assetPnl(asset) >= 0 ? 'profit' : 'loss']"
          >
            {{ formatSignedMoney(assetPnl(asset)) }} ({{ formatSignedPercent(assetPnlPercent(asset)) }})
          </div>
        </div>
        <div class="price">${{ asset.current_price.toFixed(2) }}</div>
      </div>
    </div>

    <!-- Right Column: Dynamic Price Chart & Trade Execution -->
    <div class="card" v-if="selectedAsset">
      <div class="chart-header">
        <div>
          <h2>{{ selectedAsset.company_name }} ({{ selectedAsset.ticker_symbol }})</h2>
          <div class="owned-badge">You own: {{ ownedShares(selectedAsset.id) }} share(s)</div>
          <div v-if="ownedShares(selectedAsset.id) > 0" class="position-summary">
            <span>Avg Buy: ${{ selectedHolding.avg_buy_price.toFixed(2) }}</span>
            <span :class="['pnl-badge', assetPnl(selectedAsset) >= 0 ? 'profit' : 'loss']">
              Gain/Loss: {{ formatSignedMoney(assetPnl(selectedAsset)) }} ({{ formatSignedPercent(assetPnlPercent(selectedAsset)) }})
            </span>
          </div>
        </div>
        <span class="live-price">${{ selectedAsset.current_price.toFixed(2) }}</span>
      </div>

      <div class="chart-wrapper">
        <Line :data="chartData" :options="chartOptions" />
      </div>

      <div class="order-box">
        <h4>Execute Market Order</h4>
        <div class="order-controls">
          <input v-model.number="orderQuantity" type="number" min="1" placeholder="Quantity" />
          <button @click="executeOrder('BUY')" class="btn-buy">Buy</button>
          <button @click="executeOrder('SELL')" class="btn-sell">Sell</button>
        </div>
        <p class="estimate">Estimated Total: ${{ (orderQuantity * selectedAsset.current_price).toFixed(2) }}</p>
        <p v-if="feedback" :class="feedbackType">{{ feedback }}</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import axios from 'axios';
import { io } from 'socket.io-client';
import { Line } from 'vue-chartjs';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip);

const emit = defineEmits(['balance-updated']);
const assets = ref([]);
const holdings = ref([]);
const selectedAsset = ref(null);
const priceHistory = ref({});
const orderQuantity = ref(1);
const feedback = ref('');
const feedbackType = ref('');

let socket;

const holdingsMap = computed(() => {
  const map = {};
  for (const item of holdings.value) {
    map[item.asset_id] = item;
  }
  return map;
});

function ownedShares(assetId) {
  return holdingsMap.value[assetId]?.quantity ?? 0;
}

const selectedHolding = computed(() => {
  if (!selectedAsset.value) return null;
  return holdingsMap.value[selectedAsset.value.id] ?? null;
});

function assetPnl(asset) {
  const pos = holdingsMap.value[asset.id];
  if (!pos || pos.quantity <= 0) return 0;
  return (asset.current_price - pos.avg_buy_price) * pos.quantity;
}

function assetPnlPercent(asset) {
  const pos = holdingsMap.value[asset.id];
  if (!pos || pos.quantity <= 0 || !pos.avg_buy_price) return 0;
  return ((asset.current_price - pos.avg_buy_price) / pos.avg_buy_price) * 100;
}

function formatSignedMoney(val) {
  const sign = val >= 0 ? '+' : '-';
  return `${sign}$${Math.abs(val).toFixed(2)}`;
}

function formatSignedPercent(val) {
  const sign = val >= 0 ? '+' : '-';
  return `${sign}${Math.abs(val).toFixed(2)}%`;
}

async function fetchHoldings() {
  try {
    const res = await axios.get('/trades/portfolio');
    holdings.value = res.data.holdings || [];
  } catch {
    holdings.value = [];
  }
}

function selectAsset(asset) {
  selectedAsset.value = asset;
  feedback.value = '';
}

const chartData = computed(() => {
  const history = priceHistory.value[selectedAsset.value?.ticker_symbol] || [];
  return {
    labels: history.map(p => p.time),
    datasets: [
      {
        label: `${selectedAsset.value?.ticker_symbol} Price ($)`,
        data: history.map(p => p.price),
        borderColor: '#38bdf8',
        backgroundColor: 'rgba(56, 189, 248, 0.2)',
        tension: 0.3
      }
    ]
  };
});

const chartOptions = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 0 },
  scales: {
    x: { ticks: { color: '#94a3b8' } },
    y: { ticks: { color: '#94a3b8' } }
  }
};

async function executeOrder(type) {
  feedback.value = '';
  try {
    const res = await axios.post('/trades/order', {
      assetId: selectedAsset.value.id,
      type,
      quantity: orderQuantity.value
    });
    feedback.value = res.data.message;
    feedbackType.value = 'success-msg';
    await fetchHoldings();
    emit('balance-updated');
  } catch (err) {
    feedback.value = err.response?.data?.error || 'Order failed';
    feedbackType.value = 'error-msg';
  }
}

onMounted(async () => {
  const [assetsRes] = await Promise.all([
    axios.get('/trades/assets'),
    fetchHoldings()
  ]);

  assets.value = assetsRes.data;
  const now = new Date().toLocaleTimeString();

  assetsRes.data.forEach(a => {
    priceHistory.value[a.ticker_symbol] = [{ time: now, price: a.current_price }];
  });

  if (assets.value.length > 0) {
    selectedAsset.value = assets.value[0];
  }

  socket = io('http://localhost:3000', { withCredentials: true });
  socket.on('market_update', updatedList => {
    assets.value = updatedList;
    updatedList.forEach(item => {
      if (!priceHistory.value[item.ticker_symbol]) {
        priceHistory.value[item.ticker_symbol] = [];
      }
      priceHistory.value[item.ticker_symbol].push({
        time: item.timestamp,
        price: item.current_price
      });
      if (priceHistory.value[item.ticker_symbol].length > 20) {
        priceHistory.value[item.ticker_symbol].shift();
      }
      if (selectedAsset.value?.id === item.id) {
        selectedAsset.value = item;
      }
    });
  });
});

onUnmounted(() => {
  if (socket) socket.disconnect();
});
</script>

<style scoped>
.dashboard-grid {
  display: grid;
  grid-template-columns: 320px 1fr;
  gap: 1.5rem;
}
.card {
  background: #1e293b;
  padding: 1.5rem;
  border-radius: 10px;
}
.asset-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.85rem;
  border-radius: 6px;
  cursor: pointer;
  border-bottom: 1px solid #334155;
}
.asset-row:hover, .asset-row.active {
  background: #334155;
}
.company {
  font-size: 0.8rem;
  color: #94a3b8;
}
.owned-tag {
  font-size: 0.78rem;
  color: #38bdf8;
  margin-top: 0.2rem;
}
.pnl-tag {
  font-size: 0.78rem;
  font-weight: 600;
  margin-top: 0.15rem;
}
.owned-badge {
  font-size: 0.9rem;
  color: #38bdf8;
  margin-top: 0.25rem;
}
.position-summary {
  display: flex;
  gap: 1rem;
  font-size: 0.88rem;
  color: #cbd5e1;
  margin-top: 0.25rem;
}
.pnl-badge {
  font-weight: 700;
}
.profit {
  color: #4ade80;
}
.loss {
  color: #f87171;
}
.price {
  font-weight: 700;
  color: #4ade80;
}
.chart-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}
.live-price {
  font-size: 1.5rem;
  font-weight: 700;
  color: #38bdf8;
}
.chart-wrapper {
  height: 260px;
  margin-bottom: 1.5rem;
}
.order-box {
  border-top: 1px solid #334155;
  padding-top: 1rem;
}
.order-controls {
  display: flex;
  gap: 0.75rem;
}
input {
  padding: 0.6rem;
  width: 120px;
  border-radius: 6px;
  border: 1px solid #334155;
  background: #0f172a;
  color: white;
}
.btn-buy {
  background: #22c55e;
  color: white;
  border: none;
  padding: 0.6rem 1.5rem;
  border-radius: 6px;
  font-weight: 700;
  cursor: pointer;
}
.btn-sell {
  background: #ef4444;
  color: white;
  border: none;
  padding: 0.6rem 1.5rem;
  border-radius: 6px;
  font-weight: 700;
  cursor: pointer;
}
.estimate {
  color: #94a3b8;
  font-size: 0.9rem;
}
.success-msg {
  color: #4ade80;
}
.error-msg {
  color: #f87171;
}
</style>