import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  host: 'localhost',
  port: 5432,
  database: 'bluff',
  user: 'postgres',
  password: '5693',
  connectionTimeoutMillis: 5000,
});

pool.query('SELECT NOW()')
  .then(res => {
    console.log('✅ Connected! Server time:', res.rows[0].now);
    return pool.end();
  })
  .catch(err => {
    console.error('❌ Connection error:', err.message);
    process.exit(1);
  });
