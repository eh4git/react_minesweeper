import express from "express";
import { MongoClient } from "mongodb";
import { config } from "dotenv";
import { fileURLToPath, pathToFileURL } from "node:url";

const difficulties = new Set(["easy", "intermediate", "hard", "expert"]);

// The collection is injected so the HTTP behavior can be checked without Atlas.
export function createApp(collection) {
    const app = express();
    app.use(express.json({ limit: "2kb" }));

    app.post("/api/scores", async (req, res, next) => {
        const { difficulty, time, name = "Anonymous", submissionId } = req.body ?? {};
        if (!difficulties.has(difficulty) || !Number.isSafeInteger(time) || time < 0 || time > 604800 ||
            typeof name !== "string" || name.trim().length < 1 || name.trim().length > 15 ||
            (submissionId !== undefined && (typeof submissionId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(submissionId)))) {
            return res.status(400).json({ error: "Provide a valid difficulty, time in seconds, and optional name (1–15 characters)." });
        }
        const score = { difficulty, time, name: name.trim(), createdAt: new Date(), ...(submissionId ? { _id: submissionId } : {}) };
        try {
            const result = await collection.insertOne(score);
            return res.status(201).json({ id: result.insertedId.toString(), ...score });
        } catch (error) {
            if (error.code === 11000 && submissionId) {
                try {
                    const existing = await collection.findOne({ _id: submissionId });
                    if (existing && existing.difficulty === difficulty && existing.time === time && existing.name === name.trim()) {
                        return res.status(200).json({ id: submissionId, ...existing });
                    }
                    return res.status(409).json({ error: "This submission ID has already been used." });
                } catch (lookupError) { return next(lookupError); }
            }
            return next(error);
        }
    });

    app.get("/api/scores", async (req, res, next) => {
        const { difficulty } = req.query;
        if (difficulty !== undefined && (typeof difficulty !== "string" || !difficulties.has(difficulty))) {
            return res.status(400).json({ error: "Invalid difficulty." });
        }
        try {
            const filter = difficulty ? { difficulty } : {};
            const scores = await collection.find(filter, { projection: { name: 1, difficulty: 1, time: 1, createdAt: 1 } })
                .sort({ time: 1, createdAt: 1, _id: 1 }).limit(10).toArray();
            return res.json({ scores });
        } catch (error) { return next(error); }
    });

    app.use((error, _req, res, _next) => {
        if (error.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON." });
        if (error.type === "entity.too.large") return res.status(413).json({ error: "Request body is too large." });
        console.error("Score request failed.");
        return res.status(500).json({ error: "Unable to process scores." });
    });
    return app;
}

async function start() {
    config({ path: fileURLToPath(new URL(".env", import.meta.url)), quiet: true });
    const { MONGODB_URI, DB_NAME = "minesweeper", PORT = "3001" } = process.env;
    if (!MONGODB_URI) throw new Error("MONGODB_URI is required in server/.env or the environment.");
    const port = Number(PORT);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be a valid port number.");
    let client;
    try {
        client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
        await client.connect();
        const collection = client.db(DB_NAME).collection("high_scores");
        const server = createApp(collection).listen(port, () => console.log(`Score API listening on port ${port}.`));
        server.on("error", (error) => { console.error(error.message); void client.close(); process.exitCode = 1; });
        for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => server.close(() => { void client.close(); }));
    } catch (error) {
        console.error(error.message);
        if (client) await client.close();
        throw new Error("Unable to connect to MongoDB. Check Atlas access and database configuration.");
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    start().catch(error => { console.error(error.message); process.exitCode = 1; });
}
