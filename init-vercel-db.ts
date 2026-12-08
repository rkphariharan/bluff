/**
 * Initialize Vercel Postgres Database
 * 
 * Usage:
 * 1. Set POSTGRES_URL in your .env file (get from Vercel Dashboard)
 * 2. Run: npx tsx init-vercel-db.ts
 */
import 'dotenv/config';
import pg from 'pg';
const { Pool } = pg;

const connectionString = process.env.POSTGRES_URL || process.env.DATABASE_URL;

if (!connectionString) {
  console.error('❌ POSTGRES_URL not found in environment variables');
  console.log('\nTo set up Vercel Postgres:');
  console.log('1. Go to Vercel Dashboard → Your Project → Storage');
  console.log('2. Create a Postgres database');
  console.log('3. Copy POSTGRES_URL from the Quickstart tab');
  console.log('4. Add it to your .env file');
  process.exit(1);
}

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false },
});

async function main() {
  console.log('🔌 Connecting to Vercel Postgres...');
  
  try {
    const testResult = await pool.query('SELECT NOW()');
    console.log('✅ Connected! Server time:', testResult.rows[0].now);
  } catch (err) {
    console.error('❌ Connection failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  }

  console.log('\n📦 Creating tables...');
  
  try {
    await pool.query(`
      -- Users table
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(128) PRIMARY KEY,
        name VARCHAR(255),
        email VARCHAR(255),
        mobile VARCHAR(20) UNIQUE,
        provider VARCHAR(50) DEFAULT 'direct',
        city VARCHAR(100),
        pincode VARCHAR(10),
        lat DECIMAL(10, 8),
        lon DECIMAL(11, 8),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Chat sessions table
      CREATE TABLE IF NOT EXISTS chat_sessions (
        id VARCHAR(128) PRIMARY KEY,
        user_id VARCHAR(128),
        title VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Chat messages table
      CREATE TABLE IF NOT EXISTS chat_messages (
        id VARCHAR(128) PRIMARY KEY,
        session_id VARCHAR(128),
        role VARCHAR(20) NOT NULL,
        text TEXT NOT NULL,
        is_product_related BOOLEAN DEFAULT TRUE,
        suggested_query VARCHAR(500),
        suggested_vertical VARCHAR(20),
        metadata JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Health logs table
      CREATE TABLE IF NOT EXISTS health_logs (
        id VARCHAR(128) PRIMARY KEY,
        user_id VARCHAR(128),
        check_in_window VARCHAR(20),
        place VARCHAR(100),
        water_liters DECIMAL(4, 2),
        food_notes TEXT,
        home_cooked_meals INTEGER,
        outside_meals INTEGER,
        outdoor_nature_hours DECIMAL(4, 2),
        ac_hours DECIMAL(4, 2),
        commute_mode VARCHAR(30),
        commute_minutes INTEGER,
        sleep_hours DECIMAL(4, 2),
        sleep_rested VARCHAR(20),
        screen_hours DECIMAL(4, 2),
        device_type VARCHAR(30),
        overall_score INTEGER,
        pillar_air INTEGER,
        pillar_water INTEGER,
        pillar_food INTEGER,
        pillar_sleep INTEGER,
        summary TEXT,
        suggestions JSONB DEFAULT '[]',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Reviews table
      CREATE TABLE IF NOT EXISTS reviews (
        id VARCHAR(128) PRIMARY KEY,
        user_id VARCHAR(128),
        product_name VARCHAR(255) NOT NULL,
        category VARCHAR(100),
        rating INTEGER CHECK (rating >= 1 AND rating <= 5),
        review_text TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- User interactions table
      CREATE TABLE IF NOT EXISTS user_interactions (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(128),
        interaction_type VARCHAR(50),
        query TEXT,
        vertical VARCHAR(20),
        category VARCHAR(100),
        brand VARCHAR(100),
        metadata JSONB DEFAULT '{}',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Search history table
      CREATE TABLE IF NOT EXISTS search_history (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(128),
        query TEXT NOT NULL,
        vertical VARCHAR(20),
        category VARCHAR(100),
        brand VARCHAR(100),
        results_count INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Unstructured data table
      CREATE TABLE IF NOT EXISTS unstructured_data (
        id VARCHAR(128) PRIMARY KEY,
        user_id VARCHAR(128),
        data_type VARCHAR(50) NOT NULL,
        title VARCHAR(500),
        content TEXT,
        raw_data BYTEA,
        file_name VARCHAR(255),
        mime_type VARCHAR(100),
        file_size INTEGER,
        metadata JSONB DEFAULT '{}',
        tags TEXT[],
        source VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      -- Create indexes
      CREATE INDEX IF NOT EXISTS idx_users_mobile ON users(mobile);
      CREATE INDEX IF NOT EXISTS idx_chat_sessions_user ON chat_sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id);
      CREATE INDEX IF NOT EXISTS idx_health_logs_user ON health_logs(user_id);
      CREATE INDEX IF NOT EXISTS idx_reviews_user ON reviews(user_id);
      CREATE INDEX IF NOT EXISTS idx_interactions_user ON user_interactions(user_id);
      CREATE INDEX IF NOT EXISTS idx_search_history_user ON search_history(user_id);
      CREATE INDEX IF NOT EXISTS idx_unstructured_user ON unstructured_data(user_id);
    `);

    console.log('✅ Tables created successfully!');

    // List tables
    const tablesResult = await pool.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_schema = 'public' ORDER BY table_name
    `);
    
    console.log('\n📋 Tables in database:');
    tablesResult.rows.forEach(row => console.log(`   - ${row.table_name}`));

  } catch (err) {
    console.error('❌ Table creation failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  }

  await pool.end();
  console.log('\n✅ Vercel Postgres setup complete!');
  console.log('\nNext steps:');
  console.log('1. Add POSTGRES_URL to Vercel Environment Variables');
  console.log('2. Deploy your app');
}

main().catch(console.error);
