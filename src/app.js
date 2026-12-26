const express = require('express');
const authRouter = require('./routes/auth');

const app = express();

// Allow the app to read JSON request bodies.
app.use(express.json());

// Simple health check: confirms the server is running.
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Authentication routes under /api/auth.
app.use('/api/auth', authRouter);

module.exports = app;
