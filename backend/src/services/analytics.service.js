const logRepository = require('../repositories/log.repository');

async function buildAnalytics(serviceId) {
  const latest = await logRepository.findLatestByServiceId(serviceId);
  const avgResponseTime = await logRepository.getAverageResponseTime(serviceId);
  const lastSuccessful = await logRepository.findLastSuccessful(serviceId);
  const lastFailed = await logRepository.findLastFailed(serviceId);
  const uptimeStats = await logRepository.getUptimePercentage(serviceId, 24);

  const totalCount = parseInt(uptimeStats.total_count, 10);
  const upCount = parseInt(uptimeStats.up_count, 10);
  const uptimePercentage = totalCount > 0 ? Number(((upCount / totalCount) * 100).toFixed(2)) : null;

  return {
    latestStatus: latest ? latest.uptime_status : null,
    latestStatusCode: latest ? latest.status_code : null,
    avgResponseTimeMs: avgResponseTime !== null ? Number(parseFloat(avgResponseTime).toFixed(2)) : null,
    lastSuccessfulCheck: lastSuccessful ? lastSuccessful.created_at : null,
    lastFailedCheck: lastFailed ? lastFailed.created_at : null,
    uptimePercentage24h: uptimePercentage
  };
}

module.exports = { buildAnalytics };
