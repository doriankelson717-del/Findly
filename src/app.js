const express = require('express');
const authRouter = require('./routes/auth');
const lostItemsRouter = require('./routes/lostItems');

const app = express();

// Allow the app to read JSON request bodies.
app.use(express.json());

// Simple health check: confirms the server is running.
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Authentication routes under /api/auth.
app.use('/api/auth', authRouter);

// Lost item routes under /api/lost-items.
app.use('/api/lost-items', lostItemsRouter);

module.exports = app;
