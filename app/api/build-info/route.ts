export const runtime = 'edge';
export const dynamic = 'force-dynamic';

export async function GET() {
  const endpoint = process.env.NEXT_PUBLIC_SUPABASE_URL;
  let supabaseHost: string | null = null;
  if (endpoint) {
    try {
      supabaseHost = new URL(endpoint).hostname;
    } catch {
      supabaseHost = null;
    }
  }
  return Response.json({
    build: process.env.NEXT_PUBLIC_ERP_BUILD_ID || 'unidentified-local-build',
    pdfEngine: 'server-chromium-a4',
    vercelEnv: process.env.NEXT_PUBLIC_VERCEL_ENV || null,
    gitRef: process.env.NEXT_PUBLIC_VERCEL_GIT_REF || null,
    designStorageContract: 'document-design-v1',
    supabaseHost,
  }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}
