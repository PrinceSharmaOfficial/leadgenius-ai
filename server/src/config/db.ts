import mongoose from 'mongoose';
import { env } from './env';

export type DatabaseStatus = 'connected' | 'connecting' | 'disconnected' | 'disconnecting';

const READY_STATE_MAP: Record<number, DatabaseStatus> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

const globalForMongoose = globalThis as unknown as {
  __mongooseConnPromise?: Promise<typeof mongoose> | null;
};

export function getDatabaseStatus(): DatabaseStatus {
  return READY_STATE_MAP[mongoose.connection.readyState] ?? 'disconnected';
}

export async function connectDatabase(): Promise<boolean> {
  try {
    mongoose.set('strictQuery', true);
    if (mongoose.connection.readyState === 1) {
      return true;
    }
    if (!globalForMongoose.__mongooseConnPromise) {
      globalForMongoose.__mongooseConnPromise = mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 5000,
      });
    }
    await globalForMongoose.__mongooseConnPromise;
    console.log(`[database] Connected to MongoDB (${mongoose.connection.name})`);
    return true;
  } catch (error) {
    globalForMongoose.__mongooseConnPromise = null;
    const message = error instanceof Error ? error.message : 'Unknown connection error';
    console.warn(`[database] MongoDB connection unavailable: ${message}`);
    if (env.NODE_ENV === 'production') {
      throw error;
    }
    return false;
  }
}

export async function disconnectDatabase(): Promise<void> {
  globalForMongoose.__mongooseConnPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[database] Disconnected from MongoDB');
  }
}
