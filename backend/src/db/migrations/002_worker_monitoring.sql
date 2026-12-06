-- Monitoring moves to a Cloudflare Worker (ticket 09).
-- A run claims its scheduled time slot first, so a duplicated or retried Cron Trigger
-- never checks the APIs twice.
CREATE TABLE IF NOT EXISTS run_claims (
    scheduled_time TIMESTAMPTZ PRIMARY KEY,
    claimed_at TIMESTAMPTZ NOT NULL
);

-- The scheduled time of the run that wrote a log row. Rows written before the Worker
-- (or by the local Express cron) keep NULL. created_at stays the actual check time.
ALTER TABLE service_logs ADD COLUMN IF NOT EXISTS run_time TIMESTAMPTZ;

-- At most one log row per API per run. NULL run times never conflict with each other.
ALTER TABLE service_logs
    ADD CONSTRAINT service_logs_service_id_run_time_key UNIQUE (service_id, run_time);
