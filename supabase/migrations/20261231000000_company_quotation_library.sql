-- ============================================================
-- Dubai ERP — Company Quotation Library Migration
-- Stores reusable named clause presets & spec snippet libraries
-- per company. Strictly additive, nullable-safe, idempotent.
-- App gracefully falls back to localStorage if not yet applied.
-- ============================================================

CREATE TABLE IF NOT EXISTS public.company_quotation_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  clause_presets JSONB NOT NULL DEFAULT '[]'::jsonb,
  spec_snippets JSONB NOT NULL DEFAULT '[]'::jsonb,
  default_preset_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_company_quotation_settings_company UNIQUE (company_id)
);

CREATE INDEX IF NOT EXISTS idx_company_quotation_settings_company
  ON public.company_quotation_settings(company_id);

ALTER TABLE public.company_quotation_settings ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'company_quotation_settings'
      AND policyname = 'company_quotation_settings_isolation'
  ) THEN
    CREATE POLICY company_quotation_settings_isolation ON public.company_quotation_settings
      FOR ALL
      USING (
        company_id IN (
          SELECT id FROM public.companies WHERE owner_id = auth.uid()
          UNION
          SELECT company_id FROM public.profiles WHERE id = auth.uid()
        )
      )
      WITH CHECK (
        company_id IN (
          SELECT id FROM public.companies WHERE owner_id = auth.uid()
          UNION
          SELECT company_id FROM public.profiles WHERE id = auth.uid()
        )
      );
  END IF;
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.company_quotation_settings TO authenticated;
