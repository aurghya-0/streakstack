import { handleWidgetRequest } from '@/lib/widget';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const result = await handleWidgetRequest(searchParams);

  return new Response(result.body, {
    status: result.status,
    headers: result.headers,
  });
}
