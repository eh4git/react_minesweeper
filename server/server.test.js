import assert from "node:assert/strict";
import test from "node:test";
import { createApp } from "./server.js";

test("score endpoints validate, save, sort and filter submissions", async () => {
  const saved = [];
  const collection = {
    async insertOne(score) { if (score._id && saved.some(item => item._id === score._id)) throw Object.assign(new Error("duplicate"), { code: 11000 }); saved.push(score); return { insertedId: score._id ?? "test-id" }; },
    async findOne(query) { return saved.find(item => item._id === query._id); },
    find(filter) { return { sort(order) { assert.equal(order.time, 1); return { limit(n) { assert.equal(n, 10); return { async toArray() { return saved.filter(s => !filter.difficulty || s.difficulty === filter.difficulty).sort((a, b) => a.time - b.time).slice(0, n); } }; } }; } }; }
  };
  const server = createApp(collection).listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/scores`;
  try {
    const post = body => fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    let response = await post({ difficulty: "easy", time: 12, name: "  Erik  " });
    assert.equal(response.status, 201); assert.equal((await response.json()).name, "Erik");
    response = await post({ difficulty: "hard", time: 9 }); assert.equal(response.status, 201); assert.equal((await response.json()).name, "Anonymous");
    const retry = { difficulty: "expert", time: 20, name: "Player", submissionId: "ab13f682-2487-49da-8680-f3b610a2d84d" };
    assert.equal((await post(retry)).status, 201);
    assert.equal((await post(retry)).status, 200);
    assert.equal((await post({ ...retry, name: "Different" })).status, 409);
    for (const invalid of [{ difficulty: "custom", time: 1 }, { difficulty: "easy", time: -1 }, { difficulty: "easy", time: 1.5 }, { difficulty: "easy", time: 1, name: " " }, { difficulty: "easy", time: 1, name: "x".repeat(16) }, { difficulty: "easy", time: 1, submissionId: "invalid" }]) assert.equal((await post(invalid)).status, 400);
    response = await fetch(`${base}?difficulty=easy`); assert.equal(response.status, 200); assert.equal((await response.json()).scores.length, 1);
    response = await fetch(base); assert.deepEqual((await response.json()).scores.map(s => s.time), [9, 12, 20]);
    assert.equal((await fetch(`${base}?difficulty=bad`)).status, 400);
    assert.equal((await fetch(base, { method: "POST", headers: { "content-type": "application/json" }, body: "{" })).status, 400);
  } finally { await new Promise(resolve => server.close(resolve)); }
});
