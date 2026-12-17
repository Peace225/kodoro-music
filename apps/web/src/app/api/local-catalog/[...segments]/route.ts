import {
  handleLocalCatalogRequest,
} from "../_gateway";

export const runtime = "nodejs";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: {
    params: Promise<{ segments: string[] }>;
  }
) {
  const { segments } = await context.params;

  return handleLocalCatalogRequest(request, segments);
}
