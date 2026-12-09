import { MongoClient, type Db, type Collection } from "mongodb";

const uri =
  process.env.MONGO_ATLAS_URL ??
  process.env.MONGODB_URI ??
  process.env.MONGO_URL ??
  "";

const DB_NAME = process.env.MONGO_DB_NAME ?? "squadtreat";

interface MongoGlobals {
  __squadtreatMongoClient?: MongoClient;
  __squadtreatMongoConnect?: Promise<MongoClient>;
}

const store = globalThis as unknown as MongoGlobals;

export async function getMongoClient(): Promise<MongoClient> {
  if (store.__squadtreatMongoClient) return store.__squadtreatMongoClient;
  if (store.__squadtreatMongoConnect) return store.__squadtreatMongoConnect;
  if (!uri) throw new Error("MONGO_ATLAS_URL (or MONGODB_URI) is not set.");

  const client = new MongoClient(uri, {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 10_000,
  });
  const connectPromise = client.connect().then(() => {
    store.__squadtreatMongoClient = client;
    store.__squadtreatMongoConnect = undefined;
    return client;
  }).catch((err) => {
    store.__squadtreatMongoConnect = undefined;
    throw err;
  });
  store.__squadtreatMongoConnect = connectPromise;
  return connectPromise;
}

export async function getMongoDb(): Promise<Db> {
  const client = await getMongoClient();
  return client.db(DB_NAME);
}

export async function getRoomsCollection(): Promise<Collection> {
  const db = await getMongoDb();
  return db.collection("rooms");
}
