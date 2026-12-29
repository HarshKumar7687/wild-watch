import mongoose from 'mongoose';

export async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/wildwatch';

  mongoose.set('strictQuery', true);

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 6000,
    });
    console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (err) {
    console.error(`[MongoDB] Connection failed for ${uri}`);
    console.error(`[MongoDB] Reason: ${err.message}`);
    console.error(
      '[MongoDB] Ensure MongoDB (mongod) is running locally, or update MONGO_URI in server/.env.'
    );
    throw err;
  }
}
