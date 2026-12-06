const axios = require('axios');
const env = require('../config/env');
const { lookupSafeAddresses } = require('./urlSafety');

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

// One GET that does not follow redirects. The body is discarded. Rejects on network
// errors, timeouts, or a host that now resolves to an unsafe address.
async function requestWithoutRedirects(url, timeoutMs) {
  const response = await axios.get(url, {
    timeout: timeoutMs,
    maxRedirects: 0,
    validateStatus: () => true,
    responseType: 'stream',
    lookup: lookupSafeAddresses
  });
  response.data.destroy();
  return { statusCode: response.status, location: response.headers.location || null };
}

module.exports = { pingUrl, requestWithoutRedirects };
