const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const cookieParser = require('cookie-parser');
require('dotenv').config();

const pool = require('./config/db');
const authRoutes = require('./routes/auth');
const tradeRoutes = require('./routes/trades');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL,
    credentials: true
  }
});

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/trades', tradeRoutes);

// Real-time live market feed engine (updates every 3 seconds)
setInterval(async () => {
  try {
    const [assets] = await pool.query('SELECT id, ticker_symbol, company_name, current_price FROM assets');
    const updatedAssets = [];

    for (const asset of assets) {
      const current = parseFloat(asset.current_price);
      // Simulate realistic market tick (-1.5% to +1.5%)
      const changePercent = (Math.random() - 0.495) * 0.03;
      const newPrice = Math.max(1.00, parseFloat((current * (1 + changePercent)).toFixed(2)));

      await pool.query('UPDATE assets SET current_price = ? WHERE id = ?', [newPrice, asset.id]);
      updatedAssets.push({
        id: asset.id,
        ticker_symbol: asset.ticker_symbol,
        company_name: asset.company_name,
        current_price: newPrice,
        timestamp: new Date().toLocaleTimeString()
      });
    }

    io.emit('market_update', updatedAssets);
  } catch (err) {
    console.error('Market feed error:', err.message);
  }
}, 3000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});