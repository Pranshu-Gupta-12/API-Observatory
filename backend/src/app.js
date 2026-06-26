const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.use(cors());

app.use(express.json());
app.use('/api', routes);

app.get('/health', (req, res) => {
  res.status(200).json({ success: true, status: 'healthy' });
});

app.use((req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

app.use(errorHandler);

module.exports = app;
