const { findUnsafeUrlReason } = require('../utils/urlSafety');

async function validateCreateService(req, res, next) {
  const { name, url } = req.body;
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return res.status(400).json({ success: false, error: 'name is required and must be a non-empty string' });
  }
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ success: false, error: 'url is required and must be a string' });
  }
  try {
    new URL(url);
  } catch (err) {
    return res.status(400).json({ success: false, error: 'url must be a valid URL' });
  }
  try {
    const unsafeReason = await findUnsafeUrlReason(url);
    if (unsafeReason) {
      return res.status(400).json({ success: false, error: unsafeReason });
    }
  } catch (err) {
    return next(err);
  }
  next();
}

module.exports = { validateCreateService };
