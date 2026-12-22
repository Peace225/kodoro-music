/** @jest-environment node */
import { NextRequest } from "next/server";
import { POST } from "@/app/api/local-listener/playlists/route";

const origin = "http://127.0.0.1:3001";
const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const token = Buffer.alloc(32, 5).toString("base64url");
const saved = Object.fromEntries(["NODE_ENV", "KODORO_LOCAL_PHONE_REGISTRATION", "KODORO_LOCAL_SMS_PORT"].map(key => [key, process.env[key]]));
const globalFetch = globalThis.fetch;
const backend = jest.fn();
beforeEach(() => {
  Object.assign(process.env, { NODE_ENV: "development", KODORO_LOCAL_PHONE_REGISTRATION: "1", KODORO_LOCAL_SMS_PORT: "4000" });
  backend.mockReset();
  globalThis.fetch = backend as typeof globalThis.fetch;
});
afterEach(() => {
  globalThis.fetch = globalFetch;
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
});
const next = (body: object, headers?: Record<string,string>) => new NextRequest(origin + "/api/local-listener/playlists", {
  method: "POST",
  headers: { Host: "127.0.0.1:3001", Origin: origin, Cookie: "kodoro_local_listener_session=" + token, "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body),
});
test("uses the fixed backend and forwards only the session cookie as Bearer authorization", async () => {
  backend.mockResolvedValue(new Response(JSON.stringify({ id, owner: "private" })));
  const response = await POST(next({ action: "CREATE", name: "  Ma playlist  " }));
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ id });
  const [url, request] = backend.mock.calls[0]!;
  expect(url).toBe("http://127.0.0.1:4000/api/v1/auth/playlists");
  expect(JSON.parse(request.body)).toEqual({ action: "CREATE", name: "Ma playlist" });
  const headers = new Headers(request.headers);
  expect(headers.get("authorization")).toBe("Bearer " + token);
  expect(headers.has("cookie")).toBe(false);
  expect(headers.has("origin")).toBe(false);
});
test("does not pass cross-origin, logged-out, injected identity or demo requests", async () => {
  expect((await POST(next({ action: "LIST" }, { Origin: "http://127.0.0.1:3000" }))).status).toBe(403);
  expect((await POST(next({ action: "LIST" }, { Cookie: "" }))).status).toBe(401);
  expect((await POST(next({ action: "LIST", userId: id }))).status).toBe(400);
  expect((await POST(next({ action: "ADD", playlistId: id, recordingId: "test-1" }))).status).toBe(400);
  expect(backend).not.toHaveBeenCalled();
});
test("rejects malformed success without leaking details", async () => {
  backend.mockResolvedValue(new Response(JSON.stringify({ items: [{ id, name: "Sans date", trackCount: 1 }] })));
  expect((await POST(next({ action: "LIST" }))).status).toBe(502);
});
