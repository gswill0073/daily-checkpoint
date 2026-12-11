import { collectMovieWeek } from '../server/movie-week.mjs';
import { collectSection } from '../server/sections.mjs';
import { sectionSources } from '../server/section-sources.mjs';

const noStore = { 'Cache-Control': 'no-store' };

export async function GET(request) {
  const topic = new URL(request.url).searchParams.get('topic');
  if (topic !== 'movie-week' && !Object.hasOwn(sectionSources, topic)) {
    return Response.json({ message: 'Unknown section.' }, { status: 400, headers: noStore });
  }

  try {
    const data = topic === 'movie-week' ? await collectMovieWeek() : await collectSection(topic);
    const headers = {
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Vercel-CDN-Cache-Control': data.unavailableSources?.length
        ? 's-maxage=60' : 's-maxage=600, stale-while-revalidate=600'
    };
    return Response.json(data, { headers });
  } catch {
    return Response.json({ message: 'This section is temporarily unavailable.' }, { status: 503, headers: noStore });
  }
}
