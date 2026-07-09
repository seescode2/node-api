const express = require('express');
const { dnsLookup, ping, socketCheck, traceRoute } = require('./networkTools');

const app = express();
app.use(express.json());

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/ping', asyncRoute(async (req, res) => {
  res.json(await ping(req.body));
}));

app.post('/api/tracert', asyncRoute(async (req, res) => {
  res.json(await traceRoute(req.body));
}));

app.post('/api/dns', asyncRoute(async (req, res) => {
  res.json(await dnsLookup(req.body));
}));

app.post('/api/socket', asyncRoute(async (req, res) => {
  res.json(await socketCheck(req.body));
}));

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const statusCode = error.statusCode || 500;
  res.status(statusCode).json({
    error: error.message || 'Internal Server Error',
  });
});

module.exports = app;
