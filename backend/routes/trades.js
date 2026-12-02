const express = require('express');
const pool = require('../config/db');
const authenticateToken = require('../middleware/auth');

const router = express.Router();

// Get all tradable assets
router.get('/assets', authenticateToken, async (req, res) => {
  try {
    const [assets] = await pool.query('SELECT * FROM assets ORDER BY ticker_symbol ASC');
    res.json(assets.map(a => ({ ...a, current_price: parseFloat(a.current_price) })));
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch market assets' });
  }
});

// Get user portfolio and order history
router.get('/portfolio', authenticateToken, async (req, res) => {
  try {
    const [holdings] = await pool.query(
      `SELECT p.asset_id, a.ticker_symbol, a.company_name, p.quantity, p.avg_buy_price, a.current_price
       FROM portfolios p
       JOIN assets a ON p.asset_id = a.id
       WHERE p.user_id = ? AND p.quantity > 0`,
      [req.user.id]
    );

    const [transactions] = await pool.query(
      `SELECT t.id, a.ticker_symbol, t.type, t.quantity, t.price_per_unit, t.created_at
       FROM transactions t
       JOIN assets a ON t.asset_id = a.id
       WHERE t.user_id = ?
       ORDER BY t.created_at DESC
       LIMIT 50`,
      [req.user.id]
    );

    res.json({
      holdings: holdings.map(h => ({
        ...h,
        avg_buy_price: parseFloat(h.avg_buy_price),
        current_price: parseFloat(h.current_price)
      })),
      transactions: transactions.map(t => ({
        ...t,
        price_per_unit: parseFloat(t.price_per_unit)
      }))
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch portfolio' });
  }
});

// Execute atomic BUY / SELL order
router.post('/order', authenticateToken, async (req, res) => {
  const { assetId, type, quantity } = req.body;
  const qty = parseInt(quantity, 10);

  if (!assetId || !['BUY', 'SELL'].includes(type) || isNaN(qty) || qty <= 0) {
    return res.status(400).json({ error: 'Invalid order parameters' });
  }

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    // Lock user and asset rows for atomic consistency
    const [[user]] = await connection.query('SELECT virtual_balance FROM users WHERE id = ? FOR UPDATE', [req.user.id]);
    const [[asset]] = await connection.query('SELECT current_price FROM assets WHERE id = ? FOR UPDATE', [assetId]);

    if (!user || !asset) {
      throw new Error('User or asset not found');
    }

    const price = parseFloat(asset.current_price);
    const totalCost = parseFloat((price * qty).toFixed(2));
    const currentBalance = parseFloat(user.virtual_balance);

    const [[existingHolding]] = await connection.query(
      'SELECT id, quantity, avg_buy_price FROM portfolios WHERE user_id = ? AND asset_id = ? FOR UPDATE',
      [req.user.id, assetId]
    );

    if (type === 'BUY') {
      if (currentBalance < totalCost) {
        await connection.rollback();
        return res.status(400).json({ error: 'Insufficient virtual balance' });
      }

      const newBalance = parseFloat((currentBalance - totalCost).toFixed(2));
      await connection.query('UPDATE users SET virtual_balance = ? WHERE id = ?', [newBalance, req.user.id]);

      if (existingHolding) {
        const totalQty = existingHolding.quantity + qty;
        const newAvgPrice = ((existingHolding.quantity * parseFloat(existingHolding.avg_buy_price)) + totalCost) / totalQty;
        await connection.query(
          'UPDATE portfolios SET quantity = ?, avg_buy_price = ? WHERE id = ?',
          [totalQty, newAvgPrice.toFixed(2), existingHolding.id]
        );
      } else {
        await connection.query(
          'INSERT INTO portfolios (user_id, asset_id, quantity, avg_buy_price) VALUES (?, ?, ?, ?)',
          [req.user.id, assetId, qty, price.toFixed(2)]
        );
      }
    } else if (type === 'SELL') {
      if (!existingHolding || existingHolding.quantity < qty) {
        await connection.rollback();
        return res.status(400).json({ error: 'Insufficient shares to sell' });
      }

      const newBalance = parseFloat((currentBalance + totalCost).toFixed(2));
      const remainingQty = existingHolding.quantity - qty;

      await connection.query('UPDATE users SET virtual_balance = ? WHERE id = ?', [newBalance, req.user.id]);
      await connection.query('UPDATE portfolios SET quantity = ? WHERE id = ?', [remainingQty, existingHolding.id]);
    }

    // Record transaction in audit log
    await connection.query(
      'INSERT INTO transactions (user_id, asset_id, type, quantity, price_per_unit) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, assetId, type, qty, price.toFixed(2)]
    );

    await connection.commit();
    res.json({ message: `${type} order executed successfully` });
  } catch (err) {
    await connection.rollback();
    res.status(500).json({ error: 'Transaction failed and was rolled back' });
  } finally {
    connection.release();
  }
});

module.exports = router;