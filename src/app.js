const express = require('express');
const path = require('path');
const authRouter = require('./routes/auth');
const lostItemsRouter = require('./routes/lostItems');
const foundItemsRouter = require('./routes/foundItems');
const claimsRouter = require('./routes/claims');
const reportsRouter = require('./routes/reports');
const categoriesRouter = require('./routes/categories');

const app = express();

// Allow the app to read JSON request bodies.
app.use(express.json());

// Serve uploaded item images.
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Serve the frontend.
app.use(express.static(path.join(__dirname, '../public')));

// Legacy favicon path used by some browsers.
app.get('/favicon.ico', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/favicon.svg'));
});

// Simple health check: confirms the server is running.
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Authentication routes under /api/auth.
app.use('/api/auth', authRouter);

// Lost item routes under /api/lost-items.
app.use('/api/lost-items', lostItemsRouter);

// Found item routes under /api/found-items.
app.use('/api/found-items', foundItemsRouter);

// Claim routes under /api/claims.
app.use('/api/claims', claimsRouter);

// Report routes under /api/reports.
app.use('/api/reports', reportsRouter);

// Category routes under /api/categories.
app.use('/api/categories', categoriesRouter);

module.exports = app;
