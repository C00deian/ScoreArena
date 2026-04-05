import mongoose from 'mongoose';
let isConnected = false;
let lastConnectionError: string | null = null;

function sanitizeMongoUri(uri: string) {
  try {
    const parsed = new URL(uri);
    if (parsed.username) parsed.username = '***';
    if (parsed.password) parsed.password = '***';
    return parsed.toString();
  } catch {
    console.log("formating error")
    return uri.replace(/\/\/([^:/?#]+):([^@]+)@/, '//***:***@');
  }
}

function getMongoRequired() {
  const value = String(process.env.MONGO_REQUIRED || 'true').trim().toLowerCase();
  return !['false', '0', 'no', 'off'].includes(value);
}

function formatMongoConnectionError(error: unknown, mongoUri: string) {
  if (!(error instanceof Error)) {
    return 'Unknown MongoDB connection error';
  }

  const details = [
    `MongoDB connection failed for ${sanitizeMongoUri(mongoUri)}.`,
    `Reason: ${error.message}`,
  ];

  if (error.name === 'MongooseServerSelectionError') {
    details.push(
      'If you are using MongoDB Atlas, add this machine IP to Atlas Network Access or temporarily allow 0.0.0.0/0 for local development.'
    );
    details.push('If your database password contains special characters, URL-encode it inside MONGO_URI.');
  }

  return details.join(' ');
}

export async function connectDatabase() {
  if (isConnected) return;

  const atlasUri = process.env.MONGO_URI as string;
  const localUri = "mongodb://127.0.0.1:27017/score-wala";

  try {
    // 🔥 Try Atlas first
    await mongoose.connect(atlasUri, {
      dbName: process.env.MONGO_DB_NAME || undefined,
    });

    console.log("✅ Connected to MongoDB Atlas");
    isConnected = true;

  } catch (error) {
    console.error("❌ Atlas failed, trying local MongoDB...");

    try {
      await mongoose.connect(localUri);
      console.log("✅ Connected to Local MongoDB");
      isConnected = true;
    } catch (localError) {
      console.error("❌ Local MongoDB also failed");

      throw new Error(
        formatMongoConnectionError(error, atlasUri)
      );
    }
  }
}

export function getDatabaseHealth() {
  return {
    connected: isConnected && mongoose.connection.readyState === 1,
    readyState: mongoose.connection.readyState,
    error: lastConnectionError,
  };
}

export async function disconnectDatabase() {
  await mongoose.connection.close();
  isConnected = false;
}

export { getMongoRequired };
