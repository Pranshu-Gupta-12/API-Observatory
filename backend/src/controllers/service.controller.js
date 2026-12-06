const serviceService = require('../services/service.service');
const logService = require('../services/log.service');

async function listServices(req, res) {
  const services = await serviceService.getAllServices();
  res.status(200).json({ success: true, data: services });
}

async function createService(req, res) {
  const { name, url } = req.body;
  const service = await serviceService.createService(name, url);
  res.status(201).json({ success: true, data: service });
}

async function deleteService(req, res) {
  const serviceId = parseInt(req.params.id, 10);
  if (Number.isNaN(serviceId)) {
    return res.status(400).json({ success: false, error: 'id must be a valid integer' });
  }
  await serviceService.deleteService(serviceId);
  res.status(200).json({ success: true });
}

async function getServiceLogs(req, res) {
  const serviceId = parseInt(req.params.id, 10);
  if (Number.isNaN(serviceId)) {
    return res.status(400).json({ success: false, error: 'id must be a valid integer' });
  }
  const page = req.query.page ? parseInt(req.query.page, 10) : undefined;
  const limit = req.query.limit ? parseInt(req.query.limit, 10) : undefined;
  const result = await logService.getLogsForService(serviceId, page, limit);
  res.status(200).json({ success: true, data: result });
}

module.exports = { listServices, createService, deleteService, getServiceLogs };
