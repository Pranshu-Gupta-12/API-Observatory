const { pool } = require('../config/db');

const services = [
  { name: 'GitHub API', url: 'https://api.github.com' },
  { name: 'JSONPlaceholder', url: 'https://jsonplaceholder.typicode.com/posts/1' },
  { name: 'HTTPBin', url: 'https://httpbin.org/get' }
];

async function seed() {
  try {
    for (const service of services) {
      await pool.query(
        'INSERT INTO services (name, url) VALUES ($1, $2) ON CONFLICT (url) DO NOTHING',
        [service.name, service.url]
      );
    }
    console.log('Seed completed successfully');
  } catch (err) {
    console.error('Seed failed', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

seed();
