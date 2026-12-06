// Local stand-in for Neon's SQL-over-HTTP endpoint, so `npm run dev` can run a full monitoring
// cycle against a local Postgres without a Neon account. Development only; never deploy this.
//
//   LOCAL_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/api_observability node scripts/local-sql-proxy.js
//
// Then put NEON_FETCH_ENDPOINT=http://127.0.0.1:4444/sql in worker/.dev.vars (see README).
import http from 'node:http';
import pg from 'pg';

const PORT = Number(process.env.PROXY_PORT) || 4444;
const databaseUrl = process.env.LOCAL_DATABASE_URL;
if (!databaseUrl) {
  console.error('Set LOCAL_DATABASE_URL to the local Postgres database the Worker should use.');
  process.exit(1);
}

// Neon's driver asks for array rows with every value as raw text, and parses them itself.
const rawText = { getTypeParser: () => (value) => value };
const pool = new pg.Pool({ connectionString: databaseUrl });

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => resolve(body));
    request.on('error', reject);
  });
}

http
  .createServer(async (request, response) => {
    response.setHeader('Content-Type', 'application/json');
    try {
      const { query, params } = JSON.parse(await readBody(request));
      const result = await pool.query({ text: query, values: params, rowMode: 'array', types: rawText });
      response.end(
        JSON.stringify({
          command: result.command,
          rowCount: result.rowCount,
          fields: result.fields.map(({ name, dataTypeID }) => ({ name, dataTypeID })),
          rows: result.rows
        })
      );
      console.log(`${result.command} ${result.rowCount ?? 0} row(s)`);
    } catch (err) {
      response.statusCode = 400;
      response.end(JSON.stringify({ message: err.message, code: err.code }));
      console.error(`Query failed: ${err.message}`);
    }
  })
  .listen(PORT, '127.0.0.1', () => console.log(`Local SQL proxy on http://127.0.0.1:${PORT}/sql`));
