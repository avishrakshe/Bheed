// The Bheed API as a Vercel Function. The Android app's static export leaves this folder out
// (scripts/mobile.mjs) and calls the deployed API instead.
import { createVercelApi } from '@bheed/api/vercel';
import { after } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const handle = createVercelApi({ basePath: '/api', background: (task) => after(task) });

export const GET = handle;
export const POST = handle;
export const OPTIONS = handle;
