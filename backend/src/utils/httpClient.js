const axios = require('axios');
const env = require('../config/env');

async function pingUrl(url) {
  const startTime = Date.now();
  try {
    const response = await axios.get(url, { timeout: env.pingTimeoutMs, validateStatus: () => true });
    const responseTimeMs = Date.now() - startTime;
    return {
      statusCode: response.status,
      responseTimeMs,
      uptimeStatus: response.status >= 200 && response.status < 400 ? 'UP' : 'DOWN',
      errorMessage: response.status >= 400 ? `Received status code ${response.status}` : null
    };
  } catch (err) {
    const responseTimeMs = Date.now() - startTime;
    return {
      statusCode: null,
      responseTimeMs,
      uptimeStatus: 'DOWN',
      errorMessage: err.code === 'ECONNABORTED' ? 'Request timed out' : err.message
    };
  }
}

module.exports = { pingUrl };
