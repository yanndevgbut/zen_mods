export const dynamic = 'force-static';

export function GET() {
  return new Response(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 144"><rect width="240" height="144" fill="#17253D"/><g fill="none" stroke="#93C5FD" stroke-linecap="round" stroke-linejoin="round" stroke-width="4"><path d="m120 45 35 17-35 17-35-17z"/><path d="m85 75 35 17 35-17M85 88l35 17 35-17"/></g></svg>',
    { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' } },
  );
}
