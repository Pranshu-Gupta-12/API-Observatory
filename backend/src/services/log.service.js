const logRepository = require('../repositories/log.repository');
const serviceService = require('./service.service');
const analyticsService = require('./analytics.service');

const DEFAULT_LIMIT = 50;

async function recordLog(serviceId, statusCode, responseTimeMs, uptimeStatus, errorMessage) {
  return logRepository.create(serviceId, statusCode, responseTimeMs, uptimeStatus, errorMessage);
}

async function getLogsForService(serviceId, page, limit) {
  await serviceService.getServiceById(serviceId);
  const pageNumber = page && page > 0 ? page : 1;
  const pageSize = limit && limit > 0 ? limit : DEFAULT_LIMIT;
  const offset = (pageNumber - 1) * pageSize;

  const [logs, totalCount, analytics] = await Promise.all([
    logRepository.findByServiceId(serviceId, pageSize, offset),
    logRepository.countByServiceId(serviceId),
    analyticsService.buildAnalytics(serviceId)
  ]);

  return {
    logs,
    pagination: {
      page: pageNumber,
      limit: pageSize,
      totalCount,
      totalPages: Math.ceil(totalCount / pageSize)
    },
    analytics
  };
}

module.exports = { recordLog, getLogsForService };
