const mongoose = require('mongoose');

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/tvs_training_portal';
  
  try {
    // Attempt standard connection
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2500, // fast failover if local mongod is not running
    });
    console.log(`[MongoDB] Connected to database: ${conn.connection.host}`);
    return conn;
  } catch (err) {
    console.warn(`[MongoDB] Could not connect to ${uri} (${err.message}).`);
    console.log('[MongoDB] Starting in-memory MongoDB Server for seamless standalone operation...');
    
    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      const memUri = mongod.getUri();
      const conn = await mongoose.connect(memUri);
      console.log(`[MongoDB] Connected to In-Memory MongoDB at ${memUri}`);
      return conn;
    } catch (memErr) {
      console.error('[MongoDB] Fatal error initializing database:', memErr);
      process.exit(1);
    }
  }
};

module.exports = connectDB;
