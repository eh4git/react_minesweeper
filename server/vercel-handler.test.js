import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { createApp } from "./server.js";
import { createHandler } from "../api/scores.js";

test("function returns 503 on connection failure and reuses a recovered connection", async () => {
  let attempts = 0;
  const collection = {
    find() { return { sort() { return { limit() { return { async toArray() { return [{ name: "Tester", difficulty: "easy", time: 12 }]; } }; } }; } }; },
    async insertOne() { return { insertedId: "test-id" }; },
  };
  const handler = createHandler(async () => {
    attempts++;
    if (attempts === 1) throw new Error("test-only private connection error");
    return createApp(collection);
  });
  const app = express();
  app.use(handler);
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/scores?difficulty=easy`;
  try {
    let response = await fetch(url);
    assert.equal(response.status, 503);
    assert.doesNotMatch(JSON.stringify(await response.json()), /private connection error/);
    response = await fetch(url);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).scores[0].name, "Tester");
    response = await fetch(url);
    assert.equal(response.status, 200);
    assert.equal(attempts, 2);
    response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Tester", difficulty: "easy", time: 12 }) });
    assert.equal(response.status, 201);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
