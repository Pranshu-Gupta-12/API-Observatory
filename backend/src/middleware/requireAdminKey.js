const crypto = require('crypto');
const env = require('../config/env');

const HEADER = 'x-admin-key';

function keysMatch(given, expected) {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Guards write endpoints. With no ADMIN_API_KEY configured, every write is refused.
function requireAdminKey(req, res, next) {
  const given = req.get(HEADER);
  if (!env.adminApiKey || !given || !keysMatch(given, env.adminApiKey)) {
    return res.status(401).json({ success: false, error: 'A valid admin key is required (X-Admin-Key header)' });
  }
  next();
}

module.exports = requireAdminKey;
