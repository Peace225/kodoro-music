const { test } = require("node:test");
const assert = require("node:assert/strict");

const { createApp } = require("../dist/app.js");

async function withApp(callback) {
  const app = await createApp();

  try {
    await app.listen(0, "127.0.0.1");

    const url = await app.getUrl();

    await callback(url);
  } finally {
    await app.close();
  }
}

test("health endpoint returns HTTP 200", async () => {
  await withApp(async (url) => {
    const response = await fetch(
      `${url}/api/v1/health`
    );

    assert.equal(response.status, 200);

    const body = await response.json();

    assert.equal(body.status, "ok");
    assert.equal(body.service, "kodoro-api");
    assert.equal(body.apiVersion, "v1");

    assert.ok(
      Number.isFinite(Date.parse(body.timestamp))
    );
  });
});

test("unknown endpoint returns HTTP 404", async () => {
  await withApp(async (url) => {
    const response = await fetch(
      `${url}/api/v1/unknown`
    );

    assert.equal(response.status, 404);
  });
});

test("API includes security headers", async () => {
  await withApp(async (url) => {
    const response = await fetch(
      `${url}/api/v1/health`
    );

    assert.equal(
      response.headers.get("x-content-type-options"),
      "nosniff"
    );

    assert.ok(
      response.headers.get("x-frame-options")
    );
  });
});

test("unversioned health endpoint returns 404", async () => {
  await withApp(async (url) => {
    const response = await fetch(
      `${url}/health`
    );

    assert.equal(response.status, 404);
  });
});
