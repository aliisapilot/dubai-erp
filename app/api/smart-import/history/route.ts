/**
 * Dubai ERP: Smart Import - History & Rollback API Route
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { rollbackImportBatch } from "@/lib/smartImport/importer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function buildAuthenticatedClient(token: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
}

async function resolveUserCompanyId(supabase: ReturnType<typeof buildAuthenticatedClient>, token: string): Promise<string | null> {
  const { data: authData, error } = await supabase.auth.getUser(token);
  if (error || !authData?.user) return null;
  const userId = authData.user.id;
  const { data: ownerCo } = await supabase.from("companies").select("id").eq("owner_id", userId).maybeSingle();
  if (ownerCo?.id) return ownerCo.id;
  const { data: prof } = await supabase.from("profiles").select("company_id").eq("id", userId).maybeSingle();
  return prof?.company_id || null;
}

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.replace(/^Bearer\s+/i, "").trim();
    if (!token) return NextResponse.json({ batches: [], error: "Authentication required." }, { status: 401 });

    const supabase = buildAuthenticatedClient(token);
    const companyId = await resolveUserCompanyId(supabase, token);
    if (!companyId) return NextResponse.json({ batches: [], error: "Company profile not found." }, { status: 403 });

    const { data: batches, error } = await supabase
      .from("import_batches")
      .select("*")
      .eq("company_id", companyId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      // If table is empty or pending reload, return empty list gracefully
      return NextResponse.json({ batches: [] });
    }

    return NextResponse.json({ batches: batches || [] });
  } catch (err: unknown) {
    return NextResponse.json({ batches: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.replace(/^Bearer\s+/i, "").trim();
    if (!token) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

    const body = await req.json();
    const { batchId } = body as { batchId: string };

    if (!batchId) {
      return NextResponse.json({ error: "Batch ID required" }, { status: 400 });
    }

    const supabase = buildAuthenticatedClient(token);
    const companyId = await resolveUserCompanyId(supabase, token);
    if (!companyId) return NextResponse.json({ error: "Company profile not found." }, { status: 403 });

    // Verify batchId belongs to the authenticated user's company before rollback
    const { data: batch, error: batchErr } = await supabase
      .from("import_batches")
      .select("id, company_id")
      .eq("id", batchId)
      .eq("company_id", companyId)
      .maybeSingle();

    if (batchErr || !batch) {
      return NextResponse.json({ error: "Import batch not found or access denied." }, { status: 404 });
    }

    const result = await rollbackImportBatch(supabase, batchId);
    return NextResponse.json(result);
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Rollback failed" },
      { status: 500 }
    );
  }
}
