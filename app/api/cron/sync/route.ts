import { NextResponse } from 'next/server';
import { enqueueDueSyncJobs, processSyncJobs } from '@/lib/github/sync-worker';

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get('authorization');
  return header === `Bearer ${secret}`;
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const queued = await enqueueDueSyncJobs();
    const result = await processSyncJobs();
    return NextResponse.json({ queued, ...result });
  } catch (error) {
    console.error('Cron sync failed:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Cron sync failed',
      },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  return GET(request);
}
