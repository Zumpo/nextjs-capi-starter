import { GET as readTag, POST as collect } from '@zumpo/tracking/next/proxy';

export const dynamic = 'force-dynamic';

// Next 15 requires promise-based route params. The SDK also supports older Next versions.
type Context = { params: Promise<{ path: string[] }> };

export async function GET(request: Request, context: Context) {
  return readTag(request, context);
}

export async function POST(request: Request, context: Context) {
  return collect(request, context);
}
