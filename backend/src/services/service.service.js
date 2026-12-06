const serviceRepository = require('../repositories/service.repository');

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
  try {
    return await serviceRepository.create(name.trim(), url.trim());
  } catch (err) {
    // A concurrent create can pass the check above too; the unique index rejects the loser.
    if (err.code === UNIQUE_VIOLATION) {
      throw duplicateUrl();
    }
    throw err;
  }
}

async function deleteService(id) {
  const deleted = await serviceRepository.remove(id);
  if (!deleted) {
    throw new HttpError(404, `Service with id ${id} not found`);
  }
}

module.exports = { getAllServices, getServiceById, createService, deleteService, HttpError };
