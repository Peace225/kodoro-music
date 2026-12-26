import { NextRequest } from "next/server";
import { BodyTooLarge, boundedBody, mappedStatus, profileContext, profileFailure, profileJson } from "../profile/_shared";
import { parseOrganizationBusinessRequest, parseOrganizationBusinessSnapshot } from "../../../../features/music-business/services/organization-business-contract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ctx = profileContext(request, true);
  if (!ctx.ok) return ctx.response;
  let value: unknown;
  try {
    if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") return profileFailure(400);
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await boundedBody(request, 8192)));
  } catch (error) {
    return profileFailure(error instanceof BodyTooLarge ? 413 : 400);
  }
  const input = parseOrganizationBusinessRequest(value);
  if (!input) return profileFailure(400);
  let response: Response;
  try {
    response = await fetch(ctx.base + "/auth/organization-business", {
      method: "POST",
      headers: { Authorization: ctx.authorization, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(input), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
    });
  } catch {
    return profileFailure(503);
  }
  if (!response.ok) return profileFailure(mappedStatus(response.status));
  try {
    const parsed = parseOrganizationBusinessSnapshot(input, await response.json());
    return parsed ? profileJson(parsed) : profileFailure(502);
  } catch {
    return profileFailure(502);
  }
}
