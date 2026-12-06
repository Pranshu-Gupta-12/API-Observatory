-- Least-privilege database role for the monitoring Worker (run once, as the database owner,
-- in Neon's SQL editor; ticket 12). Replace the password with a long random one, then store
-- the role's connection string as the Worker secret DATABASE_URL.
--
-- The Worker can read monitored APIs, write check results and run claims, and delete old logs.
-- It cannot change or delete monitored APIs, alter the schema, or read anything else.

CREATE ROLE api_observatory_worker WITH LOGIN PASSWORD 'replace-with-a-long-random-password';

GRANT USAGE ON SCHEMA public TO api_observatory_worker;

-- Read the monitored APIs.
GRANT SELECT ON services TO api_observatory_worker;

-- Write check results. SELECT is needed by the claim query (has this run written logs yet?)
-- and by the daily retention delete (ticket 10), which is what DELETE is for.
GRANT SELECT, INSERT, DELETE ON service_logs TO api_observatory_worker;
GRANT USAGE ON SEQUENCE service_logs_id_seq TO api_observatory_worker;

-- Claim a run's time slot, or take over a stale claim (INSERT ... ON CONFLICT DO UPDATE ... WHERE).
GRANT SELECT, INSERT, UPDATE ON run_claims TO api_observatory_worker;
