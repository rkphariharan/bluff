/**
 * PostgreSQL Database Service for BLUFF
 * Stores: User profiles, Chat history, Health logs, Reviews, User interactions
 */

import pkg from 'pg';
const { Pool } = pkg;

// Database connection pool
let pool: pkg.Pool | null = null;

export function getDbPool(): pkg.Pool {
  if (!pool) {
    // Support Vercel Postgres (POSTGRES_URL) or individual env vars
    const connectionString = process.env.POSTGRES_URL || process.env.DATABASE_URL;
    
    if (connectionString) {
      pool = new Pool({
        connectionString,
        ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined,
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
      });
    } else {
      pool = new Pool({
        host: process.env.POSTGRES_HOST || 'localhost',
        port: parseInt(process.env.POSTGRES_PORT || '5432'),
        database: process.env.POSTGRES_DATABASE || process.env.POSTGRES_DB || 'bluff',
        user: process.env.POSTGRES_USER || 'postgres',
        password: process.env.POSTGRES_PASSWORD || 'postgres',
        ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : undefined,
        max: 10,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
      });
    }

    pool.on('error', (err) => {
      console.error('PostgreSQL pool error:', err.message);
    });
  }
  return pool;
}

// Check if database is connected
export async function isDatabaseConnected(): Promise<boolean> {
  try {
    const db = getDbPool();
    const result = await db.query('SELECT 1');
    return result.rows.length > 0;
  } catch {
    return false;
  }
}

// Initialize database tables
export async function initializeDatabase(): Promise<boolean> {
  try {
    const db = getDbPool();
    
    await db.query(`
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

      -- Health logs table (Daily Habits)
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

      -- User interactions table (for analytics)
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

      -- Unstructured data table (documents, files, raw content)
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
      CREATE INDEX IF NOT EXISTS idx_chat_sessions_user ON chat_sessions(user_id);
      CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id);
      CREATE INDEX IF NOT EXISTS idx_health_logs_user ON health_logs(user_id);
      CREATE INDEX IF NOT EXISTS idx_reviews_user ON reviews(user_id);
      CREATE INDEX IF NOT EXISTS idx_interactions_user ON user_interactions(user_id);
      CREATE INDEX IF NOT EXISTS idx_search_history_user ON search_history(user_id);
      CREATE INDEX IF NOT EXISTS idx_unstructured_user ON unstructured_data(user_id);
      CREATE INDEX IF NOT EXISTS idx_unstructured_type ON unstructured_data(data_type);
      CREATE INDEX IF NOT EXISTS idx_unstructured_tags ON unstructured_data USING GIN(tags);
    `);

    console.log('✅ PostgreSQL database tables initialized');
    return true;
  } catch (err) {
    console.error('❌ PostgreSQL initialization failed:', err instanceof Error ? err.message : err);
    return false;
  }
}

// User operations
export async function upsertUser(user: {
  id: string;
  name?: string;
  email?: string;
  mobile?: string;
  provider?: string;
  city?: string;
  pincode?: string;
  lat?: number;
  lon?: number;
}): Promise<boolean> {
  try {
    const db = getDbPool();
    await db.query(`
      INSERT INTO users (id, name, email, mobile, provider, city, pincode, lat, lon, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET
        name = COALESCE(EXCLUDED.name, users.name),
        email = COALESCE(EXCLUDED.email, users.email),
        mobile = COALESCE(EXCLUDED.mobile, users.mobile),
        city = COALESCE(EXCLUDED.city, users.city),
        pincode = COALESCE(EXCLUDED.pincode, users.pincode),
        lat = COALESCE(EXCLUDED.lat, users.lat),
        lon = COALESCE(EXCLUDED.lon, users.lon),
        updated_at = CURRENT_TIMESTAMP
    `, [user.id, user.name, user.email, user.mobile, user.provider, user.city, user.pincode, user.lat, user.lon]);
    return true;
  } catch (err) {
    console.error('DB upsertUser error:', err);
    return false;
  }
}

export async function getUser(userId: string): Promise<Record<string, unknown> | null> {
  try {
    const db = getDbPool();
    const result = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
    return result.rows[0] || null;
  } catch {
    return null;
  }
}

// Chat operations
export async function saveChatSession(session: {
  id: string;
  userId?: string;
  title: string;
}): Promise<boolean> {
  try {
    const db = getDbPool();
    await db.query(`
      INSERT INTO chat_sessions (id, user_id, title, updated_at)
      VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        updated_at = CURRENT_TIMESTAMP
    `, [session.id, session.userId, session.title]);
    return true;
  } catch (err) {
    console.error('DB saveChatSession error:', err);
    return false;
  }
}

export async function saveChatMessage(message: {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  text: string;
  isProductRelated?: boolean;
  suggestedQuery?: string;
  suggestedVertical?: string;
  metadata?: Record<string, unknown>;
}): Promise<boolean> {
  try {
    const db = getDbPool();
    await db.query(`
      INSERT INTO chat_messages (id, session_id, role, text, is_product_related, suggested_query, suggested_vertical, metadata)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `, [
      message.id,
      message.sessionId,
      message.role,
      message.text,
      message.isProductRelated ?? true,
      message.suggestedQuery,
      message.suggestedVertical,
      JSON.stringify(message.metadata || {})
    ]);
    return true;
  } catch (err) {
    console.error('DB saveChatMessage error:', err);
    return false;
  }
}

export async function getChatHistory(userId: string, limit = 25): Promise<Record<string, unknown>[]> {
  try {
    const db = getDbPool();
    const result = await db.query(`
      SELECT cs.*, 
             (SELECT COUNT(*) FROM chat_messages WHERE session_id = cs.id) as message_count
      FROM chat_sessions cs
      WHERE cs.user_id = $1
      ORDER BY cs.updated_at DESC
      LIMIT $2
    `, [userId, limit]);
    return result.rows;
  } catch {
    return [];
  }
}

// Health log operations
export async function saveHealthLog(log: {
  id: string;
  userId?: string;
  checkInWindow: string;
  place: string;
  waterLiters: number;
  foodNotes: string;
  homeCookedMeals: number;
  outsideMeals: number;
  outdoorNatureHours: number;
  acHours: number;
  commuteMode: string;
  commuteMinutes: number;
  sleepHours: number;
  sleepRested: string;
  screenHours: number;
  deviceType: string;
  overallScore: number;
  pillarAir: number;
  pillarWater: number;
  pillarFood: number;
  pillarSleep: number;
  summary: string;
  suggestions: string[];
}): Promise<boolean> {
  try {
    const db = getDbPool();
    await db.query(`
      INSERT INTO health_logs (
        id, user_id, check_in_window, place, water_liters, food_notes,
        home_cooked_meals, outside_meals, outdoor_nature_hours, ac_hours,
        commute_mode, commute_minutes, sleep_hours, sleep_rested,
        screen_hours, device_type, overall_score, pillar_air, pillar_water,
        pillar_food, pillar_sleep, summary, suggestions
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
    `, [
      log.id, log.userId, log.checkInWindow, log.place, log.waterLiters, log.foodNotes,
      log.homeCookedMeals, log.outsideMeals, log.outdoorNatureHours, log.acHours,
      log.commuteMode, log.commuteMinutes, log.sleepHours, log.sleepRested,
      log.screenHours, log.deviceType, log.overallScore, log.pillarAir, log.pillarWater,
      log.pillarFood, log.pillarSleep, log.summary, JSON.stringify(log.suggestions)
    ]);
    return true;
  } catch (err) {
    console.error('DB saveHealthLog error:', err);
    return false;
  }
}

// Review operations
export async function saveReview(review: {
  id: string;
  userId?: string;
  productName: string;
  category: string;
  rating: number;
  reviewText: string;
}): Promise<boolean> {
  try {
    const db = getDbPool();
    await db.query(`
      INSERT INTO reviews (id, user_id, product_name, category, rating, review_text)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [review.id, review.userId, review.productName, review.category, review.rating, review.reviewText]);
    return true;
  } catch (err) {
    console.error('DB saveReview error:', err);
    return false;
  }
}

export async function getReviews(userId: string, limit = 50): Promise<Record<string, unknown>[]> {
  try {
    const db = getDbPool();
    const result = await db.query(`
      SELECT * FROM reviews
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT $2
    `, [userId, limit]);
    return result.rows;
  } catch {
    return [];
  }
}

// Interaction logging
export async function logInteraction(interaction: {
  userId?: string;
  type: string;
  query?: string;
  vertical?: string;
  category?: string;
  brand?: string;
  metadata?: Record<string, unknown>;
}): Promise<boolean> {
  try {
    const db = getDbPool();
    await db.query(`
      INSERT INTO user_interactions (user_id, interaction_type, query, vertical, category, brand, metadata)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
    `, [
      interaction.userId,
      interaction.type,
      interaction.query,
      interaction.vertical,
      interaction.category,
      interaction.brand,
      JSON.stringify(interaction.metadata || {})
    ]);
    return true;
  } catch (err) {
    console.error('DB logInteraction error:', err);
    return false;
  }
}

// Search history
export async function logSearch(search: {
  userId?: string;
  query: string;
  vertical?: string;
  category?: string;
  brand?: string;
  resultsCount?: number;
}): Promise<boolean> {
  try {
    const db = getDbPool();
    await db.query(`
      INSERT INTO search_history (user_id, query, vertical, category, brand, results_count)
      VALUES ($1, $2, $3, $4, $5, $6)
    `, [search.userId, search.query, search.vertical, search.category, search.brand, search.resultsCount]);
    return true;
  } catch (err) {
    console.error('DB logSearch error:', err);
    return false;
  }
}

// Unstructured data operations
export async function saveUnstructuredData(data: {
  id: string;
  userId?: string;
  dataType: string;
  title?: string;
  content?: string;
  rawData?: Buffer;
  fileName?: string;
  mimeType?: string;
  fileSize?: number;
  metadata?: Record<string, unknown>;
  tags?: string[];
  source?: string;
}): Promise<boolean> {
  try {
    const db = getDbPool();
    await db.query(`
      INSERT INTO unstructured_data (id, user_id, data_type, title, content, raw_data, file_name, mime_type, file_size, metadata, tags, source)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      ON CONFLICT (id) DO UPDATE SET
        title = COALESCE(EXCLUDED.title, unstructured_data.title),
        content = COALESCE(EXCLUDED.content, unstructured_data.content),
        raw_data = COALESCE(EXCLUDED.raw_data, unstructured_data.raw_data),
        metadata = COALESCE(EXCLUDED.metadata, unstructured_data.metadata),
        tags = COALESCE(EXCLUDED.tags, unstructured_data.tags),
        updated_at = CURRENT_TIMESTAMP
    `, [
      data.id, data.userId, data.dataType, data.title, data.content,
      data.rawData, data.fileName, data.mimeType, data.fileSize,
      JSON.stringify(data.metadata || {}), data.tags || [], data.source
    ]);
    return true;
  } catch (err) {
    console.error('DB saveUnstructuredData error:', err);
    return false;
  }
}

export async function getUnstructuredData(id: string): Promise<Record<string, unknown> | null> {
  try {
    const db = getDbPool();
    const result = await db.query('SELECT * FROM unstructured_data WHERE id = $1', [id]);
    return result.rows[0] || null;
  } catch {
    return null;
  }
}

export async function getUnstructuredDataByUser(userId: string, dataType?: string, limit = 50): Promise<Record<string, unknown>[]> {
  try {
    const db = getDbPool();
    const query = dataType
      ? 'SELECT * FROM unstructured_data WHERE user_id = $1 AND data_type = $2 ORDER BY created_at DESC LIMIT $3'
      : 'SELECT * FROM unstructured_data WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2';
    const params = dataType ? [userId, dataType, limit] : [userId, limit];
    const result = await db.query(query, params);
    return result.rows;
  } catch {
    return [];
  }
}

export async function deleteUnstructuredData(id: string): Promise<boolean> {
  try {
    const db = getDbPool();
    await db.query('DELETE FROM unstructured_data WHERE id = $1', [id]);
    return true;
  } catch (err) {
    console.error('DB deleteUnstructuredData error:', err);
    return false;
  }
}
