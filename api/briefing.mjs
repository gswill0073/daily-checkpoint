import { collectBriefing } from '../server/briefing.mjs';

const headers = { 'Cache-Control': 'no-store' };

export async function GET() {
  try {
    return Response.json(await collectBriefing(), { headers });
  } catch {
    return Response.json({ message: 'News sources are temporarily unavailable.' }, { status: 503, headers });
  }
}
