const serviceRepository = require('../repositories/service.repository');
const logService = require('../services/log.service');
const { pingUrl } = require('../utils/httpClient');
const logger = require('../utils/logger');

async function checkService(service) {
  const result = await pingUrl(service.url);
  await logService.recordLog(
    service.id,
    result.statusCode,
    result.responseTimeMs,
    result.uptimeStatus,
    result.errorMessage
  );
  return { serviceId: service.id, name: service.name, ...result };
}

async function runMonitoringCycle() {
  const services = await serviceRepository.findAll();
  if (services.length === 0) {
    logger.info('No services registered, skipping monitoring cycle');
    return [];
  }

  logger.info(`Starting monitoring cycle for ${services.length} services`);

  const results = await Promise.allSettled(services.map((service) => checkService(service)));

  results.forEach((result, index) => {
    const service = services[index];
    if (result.status === 'fulfilled') {
      logger.info(`Checked ${service.name}`, result.value);
    } else {
      logger.error(`Failed to check ${service.name}`, result.reason);
    }
  });

  return results;
}

module.exports = { runMonitoringCycle, checkService };
