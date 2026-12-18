import { MongoClient } from "mongodb";
import { createApp } from "../server/server.js";

async function connectApp() {
  const { MONGODB_URI, DB_NAME = "minesweeper" } = process.env;
  if (!MONGODB_URI) throw new Error("MongoDB configuration is missing.");
  const client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    await client.connect();
    return createApp(client.db(DB_NAME).collection("high_scores"));
  } catch (error) {
    await client.close();
    throw error;
  }
}

// Reuse the connection within a warm function instance, and allow retries after failure.
export function createHandler(connect = connectApp) {
  let appPromise;
  return async (req, res) => {
    if (!appPromise) appPromise = connect().catch(error => { appPromise = undefined; throw error; });
    let app;
    try { app = await appPromise; }
    catch {
      return res.status(503).json({ error: "Score service is unavailable." });
    }
    return app(req, res);
  };
}

export default createHandler();
