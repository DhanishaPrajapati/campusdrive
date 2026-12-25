const mongoose = require('mongoose');
const { env } = require('./env');

async function connectDB() {
  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(env.mongodbUri, {
    autoIndex: true,
    serverSelectionTimeoutMS: 15000,
  });

  console.log(`[DB] Connected to MongoDB: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
}

module.exports = connectDB;
