/**
 * MongoDB Database Service for BLUFF
 * Stores: User profiles, Chat history, Health logs, Reviews, User interactions, Unstructured data
 */

import { MongoClient, Db, Collection, ObjectId } from 'mongodb';

let client: MongoClient | null = null;
let db: Db | null = null;

const MONGODB_URI = process.env.MONGODB_URI || '';
const DB_NAME = 'bluff';

export async function connectMongo(): Promise<Db> {
  if (db) return db;

  if (!MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured in environment variables.');
  }

  try {
    client = new MongoClient(MONGODB_URI);
    await client.connect();
    db = client.db(DB_NAME);
    console.log('✅ Connected to MongoDB Atlas');
    
    // Create indexes
    await createIndexes();
    
    return db;
  } catch (err) {
    console.error('❌ MongoDB connection failed:', err);
    throw err;
  }
}

export async function getDb(): Promise<Db> {
  if (!db) {
    return connectMongo();
  }
  return db;
}

async function createIndexes(): Promise<void> {
  if (!db) return;
  
  try {
    // Users - unique mobile
    await db.collection('users').createIndex({ mobile: 1 }, { unique: true });
    await db.collection('users').createIndex({ email: 1 }, { sparse: true });
    
    // Chat
    await db.collection('chat_sessions').createIndex({ user_id: 1 });
    await db.collection('chat_messages').createIndex({ session_id: 1 });
    
    // Others
    await db.collection('health_logs').createIndex({ user_id: 1 });
    await db.collection('reviews').createIndex({ user_id: 1 });
    await db.collection('user_interactions').createIndex({ user_id: 1 });
    await db.collection('search_history').createIndex({ user_id: 1 });
    await db.collection('unstructured_data').createIndex({ user_id: 1 });
    await db.collection('unstructured_data').createIndex({ data_type: 1 });
    await db.collection('unstructured_data').createIndex({ tags: 1 });
    
    console.log('✅ MongoDB indexes created');
  } catch (err) {
    // Indexes may already exist
    console.log('MongoDB indexes:', err instanceof Error ? err.message : 'created or already exist');
  }
}

// Check if database is connected
export async function isDatabaseConnected(): Promise<boolean> {
  try {
    const database = await getDb();
    await database.command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}

// ============ USER OPERATIONS ============

export interface UserDocument {
  _id?: ObjectId;
  id: string;
  name: string;
  email?: string;
  mobile: string;
  provider: string;
  city?: string;
  pincode?: string;
  lat?: number;
  lon?: number;
  created_at: Date;
  updated_at: Date;
}

export async function createUser(user: {
  id: string;
  name: string;
  email?: string;
  mobile: string;
  provider?: string;
}): Promise<boolean> {
  try {
    const database = await getDb();
    await database.collection<UserDocument>('users').insertOne({
      id: user.id,
      name: user.name,
      email: user.email,
      mobile: user.mobile,
      provider: user.provider || 'direct',
      created_at: new Date(),
      updated_at: new Date(),
    });
    return true;
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 11000) {
      throw new Error('An account already exists with this mobile number.');
    }
    console.error('DB createUser error:', err);
    throw err;
  }
}

export async function getUserByMobile(mobile: string): Promise<UserDocument | null> {
  try {
    const database = await getDb();
    return await database.collection<UserDocument>('users').findOne({ mobile });
  } catch (err) {
    console.error('DB getUserByMobile error:', err);
    return null;
  }
}

export async function getUserById(id: string): Promise<UserDocument | null> {
  try {
    const database = await getDb();
    return await database.collection<UserDocument>('users').findOne({ id });
  } catch (err) {
    console.error('DB getUserById error:', err);
    return null;
  }
}

export async function updateUser(id: string, updates: Partial<UserDocument>): Promise<boolean> {
  try {
    const database = await getDb();
    await database.collection<UserDocument>('users').updateOne(
      { id },
      { $set: { ...updates, updated_at: new Date() } }
    );
    return true;
  } catch (err) {
    console.error('DB updateUser error:', err);
    return false;
  }
}

// ============ CHAT OPERATIONS ============

export async function saveChatSession(session: {
  id: string;
  userId?: string;
  title: string;
}): Promise<boolean> {
  try {
    const database = await getDb();
    await database.collection('chat_sessions').updateOne(
      { id: session.id },
      {
        $set: {
          id: session.id,
          user_id: session.userId,
          title: session.title,
          updated_at: new Date(),
        },
        $setOnInsert: { created_at: new Date() },
      },
      { upsert: true }
    );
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
    const database = await getDb();
    await database.collection('chat_messages').insertOne({
      id: message.id,
      session_id: message.sessionId,
      role: message.role,
      text: message.text,
      is_product_related: message.isProductRelated ?? true,
      suggested_query: message.suggestedQuery,
      suggested_vertical: message.suggestedVertical,
      metadata: message.metadata || {},
      created_at: new Date(),
    });
    return true;
  } catch (err) {
    console.error('DB saveChatMessage error:', err);
    return false;
  }
}

export async function getChatHistory(userId: string, limit = 25): Promise<Record<string, unknown>[]> {
  try {
    const database = await getDb();
    return await database.collection('chat_sessions')
      .find({ user_id: userId })
      .sort({ updated_at: -1 })
      .limit(limit)
      .toArray();
  } catch {
    return [];
  }
}

// ============ HEALTH LOG OPERATIONS ============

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
    const database = await getDb();
    await database.collection('health_logs').insertOne({
      ...log,
      user_id: log.userId,
      check_in_window: log.checkInWindow,
      water_liters: log.waterLiters,
      food_notes: log.foodNotes,
      home_cooked_meals: log.homeCookedMeals,
      outside_meals: log.outsideMeals,
      outdoor_nature_hours: log.outdoorNatureHours,
      ac_hours: log.acHours,
      commute_mode: log.commuteMode,
      commute_minutes: log.commuteMinutes,
      sleep_hours: log.sleepHours,
      sleep_rested: log.sleepRested,
      screen_hours: log.screenHours,
      device_type: log.deviceType,
      overall_score: log.overallScore,
      pillar_air: log.pillarAir,
      pillar_water: log.pillarWater,
      pillar_food: log.pillarFood,
      pillar_sleep: log.pillarSleep,
      created_at: new Date(),
    });
    return true;
  } catch (err) {
    console.error('DB saveHealthLog error:', err);
    return false;
  }
}

// ============ REVIEW OPERATIONS ============

export async function saveReview(review: {
  id: string;
  userId?: string;
  productName: string;
  category: string;
  rating: number;
  reviewText: string;
}): Promise<boolean> {
  try {
    const database = await getDb();
    await database.collection('reviews').insertOne({
      id: review.id,
      user_id: review.userId,
      product_name: review.productName,
      category: review.category,
      rating: review.rating,
      review_text: review.reviewText,
      created_at: new Date(),
    });
    return true;
  } catch (err) {
    console.error('DB saveReview error:', err);
    return false;
  }
}

export async function getReviews(userId: string, limit = 50): Promise<Record<string, unknown>[]> {
  try {
    const database = await getDb();
    return await database.collection('reviews')
      .find({ user_id: userId })
      .sort({ created_at: -1 })
      .limit(limit)
      .toArray();
  } catch {
    return [];
  }
}

// ============ INTERACTION LOGGING ============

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
    const database = await getDb();
    await database.collection('user_interactions').insertOne({
      user_id: interaction.userId,
      interaction_type: interaction.type,
      query: interaction.query,
      vertical: interaction.vertical,
      category: interaction.category,
      brand: interaction.brand,
      metadata: interaction.metadata || {},
      created_at: new Date(),
    });
    return true;
  } catch (err) {
    console.error('DB logInteraction error:', err);
    return false;
  }
}

// ============ SEARCH HISTORY ============

export async function logSearch(search: {
  userId?: string;
  query: string;
  vertical?: string;
  category?: string;
  brand?: string;
  resultsCount?: number;
}): Promise<boolean> {
  try {
    const database = await getDb();
    await database.collection('search_history').insertOne({
      user_id: search.userId,
      query: search.query,
      vertical: search.vertical,
      category: search.category,
      brand: search.brand,
      results_count: search.resultsCount,
      created_at: new Date(),
    });
    return true;
  } catch (err) {
    console.error('DB logSearch error:', err);
    return false;
  }
}

// ============ UNSTRUCTURED DATA OPERATIONS ============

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
    const database = await getDb();
    await database.collection('unstructured_data').updateOne(
      { id: data.id },
      {
        $set: {
          id: data.id,
          user_id: data.userId,
          data_type: data.dataType,
          title: data.title,
          content: data.content,
          raw_data: data.rawData,
          file_name: data.fileName,
          mime_type: data.mimeType,
          file_size: data.fileSize,
          metadata: data.metadata || {},
          tags: data.tags || [],
          source: data.source,
          updated_at: new Date(),
        },
        $setOnInsert: { created_at: new Date() },
      },
      { upsert: true }
    );
    return true;
  } catch (err) {
    console.error('DB saveUnstructuredData error:', err);
    return false;
  }
}

export async function getUnstructuredData(id: string): Promise<Record<string, unknown> | null> {
  try {
    const database = await getDb();
    return await database.collection('unstructured_data').findOne({ id });
  } catch {
    return null;
  }
}

export async function getUnstructuredDataByUser(
  userId: string,
  dataType?: string,
  limit = 50
): Promise<Record<string, unknown>[]> {
  try {
    const database = await getDb();
    const query: Record<string, unknown> = { user_id: userId };
    if (dataType) query.data_type = dataType;
    
    return await database.collection('unstructured_data')
      .find(query)
      .sort({ created_at: -1 })
      .limit(limit)
      .toArray();
  } catch {
    return [];
  }
}

export async function deleteUnstructuredData(id: string): Promise<boolean> {
  try {
    const database = await getDb();
    await database.collection('unstructured_data').deleteOne({ id });
    return true;
  } catch (err) {
    console.error('DB deleteUnstructuredData error:', err);
    return false;
  }
}

// ============ SEARCH UNSTRUCTURED DATA ============

export async function searchUnstructuredData(
  userId: string,
  searchText: string,
  limit = 20
): Promise<Record<string, unknown>[]> {
  try {
    const database = await getDb();
    return await database.collection('unstructured_data')
      .find({
        user_id: userId,
        $or: [
          { title: { $regex: searchText, $options: 'i' } },
          { content: { $regex: searchText, $options: 'i' } },
          { tags: { $in: [new RegExp(searchText, 'i')] } },
        ],
      })
      .sort({ created_at: -1 })
      .limit(limit)
      .toArray();
  } catch {
    return [];
  }
}
