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

async function createService(name, url) {
  const existing = await serviceRepository.findByUrl(url);
  if (existing) {
    throw new HttpError(409, `Service with url ${url} already exists`);
  }
  return serviceRepository.create(name.trim(), url.trim());
}

async function deleteService(id) {
  const deleted = await serviceRepository.remove(id);
  if (!deleted) {
    throw new HttpError(404, `Service with id ${id} not found`);
  }
}

module.exports = { getAllServices, getServiceById, createService, deleteService, HttpError };
