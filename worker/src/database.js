// The Worker's database adapter. `runQuery(text, params)` must resolve to the result rows.
// Production passes Neon's serverless driver (HTTP), tests pass node-postgres: the SQL is the same.

// One statement: claim this run's time slot and, only if the claim was won, list the APIs.
// A claim older than 10 minutes whose run wrote no logs belonged to a crashed run and may be taken over.
// The LEFT JOIN returns one row with a NULL id when the claim was won but no API is monitored.
const CLAIM_RUN_AND_LIST_APIS = `
  WITH claim AS (
    INSERT INTO run_claims (scheduled_time, claimed_at)
    VALUES ($1, $2)
    ON CONFLICT (scheduled_time) DO UPDATE SET claimed_at = EXCLUDED.claimed_at
      WHERE run_claims.claimed_at < EXCLUDED.claimed_at - INTERVAL '10 minutes'
        AND NOT EXISTS (SELECT 1 FROM service_logs WHERE run_time = EXCLUDED.scheduled_time)
    RETURNING scheduled_time
  )
  SELECT s.id, s.url
  FROM claim LEFT JOIN services s ON TRUE
  ORDER BY s.id`;

// One statement for every result of a run. A result already saved for this run is skipped,
// and so is the result of an API deleted while the run was checking it.
const SAVE_RESULTS = `
  INSERT INTO service_logs (service_id, status_code, response_time_ms, uptime_status, error_message, run_time)
  SELECT r.service_id, r.status_code, r.response_time_ms, r.uptime_status, r.error_message, $6
  FROM UNNEST($1::int[], $2::int[], $3::int[], $4::text[], $5::text[])
    AS r(service_id, status_code, response_time_ms, uptime_status, error_message)
  JOIN services s ON s.id = r.service_id
  ON CONFLICT (service_id, run_time) DO NOTHING`;

// Deletes by the actual check time and returns only the count, not the deleted rows.
const DELETE_LOGS_OLDER_THAN = `
  WITH deleted AS (DELETE FROM service_logs WHERE created_at < $1 RETURNING 1)
  SELECT COUNT(*)::int AS deleted FROM deleted`;

export function createMonitorDatabase(runQuery) {
  return {
    /**
     * Returns the APIs to check, or null when another invocation already owns this run.
     */
    async claimRunAndListApis(scheduledTime, claimedAt) {
      const rows = await runQuery(CLAIM_RUN_AND_LIST_APIS, [new Date(scheduledTime), new Date(claimedAt)]);
      if (rows.length === 0) {
        return null;
      }
      return rows.filter((row) => row.id !== null);
    },

    async saveResults(scheduledTime, results) {
      if (results.length === 0) {
        return;
      }
      await runQuery(SAVE_RESULTS, [
        results.map((r) => r.serviceId),
        results.map((r) => r.statusCode),
        results.map((r) => r.responseTimeMs),
        results.map((r) => r.uptimeStatus),
        results.map((r) => r.errorMessage),
        new Date(scheduledTime)
      ]);
    },

    /** Returns how many logs were deleted. */
    async deleteLogsOlderThan(cutoff) {
      const [row] = await runQuery(DELETE_LOGS_OLDER_THAN, [new Date(cutoff)]);
      return row.deleted;
    }
  };
}
