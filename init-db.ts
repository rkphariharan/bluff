/**
 * Database initialization script
 * Run: npx tsx init-db.ts
 */
import 'dotenv/config';
import { getDbPool, initializeDatabase, isDatabaseConnected } from './bluff/server/services/databaseService.js';

async function main() {
  console.log('🔌 Connecting to PostgreSQL...');
  console.log(`   Host: ${process.env.POSTGRES_HOST}`);
  console.log(`   Port: ${process.env.POSTGRES_PORT}`);
  console.log(`   Database: ${process.env.POSTGRES_DB}`);
  console.log(`   User: ${process.env.POSTGRES_USER}`);

  const connected = await isDatabaseConnected();
  if (!connected) {
    console.error('❌ Failed to connect to PostgreSQL');
    process.exit(1);
  }
  console.log('✅ Connected to PostgreSQL');

  console.log('\n📦 Initializing tables...');
  const initialized = await initializeDatabase();
  if (!initialized) {
    console.error('❌ Failed to initialize tables');
    process.exit(1);
  }

  // Verify tables
  const db = getDbPool();
  const result = await db.query(`
    SELECT table_name FROM information_schema.tables 
    WHERE table_schema = 'public' ORDER BY table_name
  `);
  console.log('\n📋 Tables created:');
  result.rows.forEach(row => console.log(`   - ${row.table_name}`));

  await db.end();
  console.log('\n✅ Database setup complete!');
}

main().catch(console.error);
