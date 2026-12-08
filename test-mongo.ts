/**
 * Test MongoDB Atlas Connection
 * Run: npx tsx test-mongo.ts
 */
import 'dotenv/config';
import { MongoClient } from 'mongodb';

const uri = process.env.MONGODB_URI || '';

if (!uri) {
  console.error('❌ MONGODB_URI not found in .env');
  process.exit(1);
}

async function main() {
  console.log('🔌 Connecting to MongoDB Atlas...');
  
  const client = new MongoClient(uri);
  
  try {
    await client.connect();
    const db = client.db('bluff');
    
    // Test connection
    await db.command({ ping: 1 });
    console.log('✅ Connected to MongoDB Atlas!');
    
    // List collections
    const collections = await db.listCollections().toArray();
    console.log('\n📋 Collections:', collections.length ? collections.map(c => c.name).join(', ') : '(none yet)');
    
    // Create indexes
    console.log('\n📦 Creating indexes...');
    await db.collection('users').createIndex({ mobile: 1 }, { unique: true });
    await db.collection('users').createIndex({ email: 1 }, { sparse: true });
    console.log('✅ Indexes created!');
    
    // Count users
    const userCount = await db.collection('users').countDocuments();
    console.log(`\n👥 Users in database: ${userCount}`);
    
  } catch (err) {
    console.error('❌ Error:', err instanceof Error ? err.message : err);
  } finally {
    await client.close();
    console.log('\n✅ Connection closed');
  }
}

main();
