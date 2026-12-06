const serviceRepository = require('../repositories/service.repository');
const { requestWithoutRedirects } = require('../utils/httpClient');
const { findUnsafeUrlReason } = require('../utils/urlSafety');

class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

async function getAllServices() {
  return serviceRepository.findAll();
}

async function getServiceById(id) {
  const service = await serviceRepository.findById(id);
  if (!service) {
    throw new HttpError(404, `Service with id ${id} not found`);
  }
  return service;
}

const UNIQUE_VIOLATION = '23505';

// Each monitoring run checks every API; 40 keeps a Cloudflare Worker run within the
// free plan's 50-subrequest budget, with room left for its database calls.
const MAX_SERVICES = 40;

const REDIRECT_PROBE_TIMEOUT_MS = 3000;

async function createService(name, url) {
  const duplicateUrl = () => new HttpError(409, `Service with url ${url} already exists`);
  if (await serviceRepository.findByUrl(url)) {
    throw duplicateUrl();
  }
  if ((await serviceRepository.count()) >= MAX_SERVICES) {
    throw new HttpError(
      409,
      `Limit reached: at most ${MAX_SERVICES} APIs can be monitored. Delete one before adding another.`
    );
  }
  let service;
  try {
    service = await serviceRepository.create(name.trim(), url.trim());
  } catch (err) {
    // A concurrent create can pass the check above too; the unique index rejects the loser.
    if (err.code === UNIQUE_VIOLATION) {
      throw duplicateUrl();
    }
    throw err;
  }
  const redirectsTo = await findRedirectTarget(service.url);
  return redirectsTo ? { ...service, redirectsTo } : service;
}

// The monitor does not follow redirects, so a redirecting URL is worth a warning.
// The check is advisory: if it fails for any reason, the API is still added.
async function findRedirectTarget(url) {
  try {
    const { statusCode, location } = await requestWithoutRedirects(url, REDIRECT_PROBE_TIMEOUT_MS);
    const isRedirect = statusCode >= 300 && statusCode < 400;
    if (!isRedirect || !location) return null;
    const target = new URL(location, url).href;
    // Only suggest a URL that could itself be added (same rules as on create).
    return (await findUnsafeUrlReason(target)) ? null : target;
  } catch (err) {
    return null;
  }
}

async function deleteService(id) {
  const deleted = await serviceRepository.remove(id);
  if (!deleted) {
    throw new HttpError(404, `Service with id ${id} not found`);
  }
}

module.exports = { getAllServices, getServiceById, createService, deleteService, HttpError };
