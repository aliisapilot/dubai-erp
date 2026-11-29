/**
 * Dubai ERP: Smart Import - Data Export API Route
 */

import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  fetchExportData,
  generateCsvExport,
  generateExcelExport,
  ExportModule,
} from "@/lib/smartImport/exporter";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const moduleName = (searchParams.get("module") || "customers") as ExportModule;
    const format = searchParams.get("format") || "xlsx";

    // Require authenticated session
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.replace(/^Bearer\s+/i, "").trim();
    if (!token) {
      return NextResponse.json({ error: "Unauthorized: Authentication required." }, { status: 401 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const supabase = createClient(supabaseUrl, supabaseKey, {
      auth: { persistSession: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    // Verify token and resolve authenticated user's company
    const { data: authData, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !authData?.user) {
      return NextResponse.json({ error: "Unauthorized: Invalid or expired session." }, { status: 401 });
    }
    const userId = authData.user.id;

    // Resolve company scoped to the authenticated user (owner or profile member)
    let companyId = "";
    const { data: ownerCo } = await supabase
      .from("companies")
      .select("id")
      .eq("owner_id", userId)
      .maybeSingle();
    if (ownerCo?.id) {
      companyId = ownerCo.id;
    } else {
      const { data: prof } = await supabase
        .from("profiles")
        .select("company_id")
        .eq("id", userId)
        .maybeSingle();
      companyId = prof?.company_id || "";
    }

    if (!companyId) {
      return NextResponse.json({ error: "Company profile not found for this account." }, { status: 403 });
    }

    const { headers, rows } = await fetchExportData(supabase, moduleName, companyId);

    if (format === "csv") {
      const csvStr = generateCsvExport(headers, rows);
      return new NextResponse(csvStr, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="dubai_erp_${moduleName}_export.csv"`,
        },
      });
    }

    const buffer = generateExcelExport(headers, rows, moduleName);
    return new NextResponse(buffer as unknown as BodyInit, {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="dubai_erp_${moduleName}_export.xlsx"`,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Export failed" },
      { status: 500 }
    );
  }
}
