-- Remote version: 20270102022234
-- Phase C: Fee ledger/voucher tracking columns on dating_applications and P&L closing/NPS links on dating_events

ALTER TABLE core.dating_applications
  ADD COLUMN IF NOT EXISTS fee_paid_manual BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS discount_amount NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS voucher_deducted_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS ledger_income_id UUID NULL REFERENCES core.income_entries(id) ON DELETE SET NULL;

DO $chk$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'dating_applications_discount_amount_check'
      AND conrelid = 'core.dating_applications'::regclass
  ) THEN
    ALTER TABLE core.dating_applications
      ADD CONSTRAINT dating_applications_discount_amount_check CHECK (discount_amount >= 0);
  END IF;
END $chk$;

CREATE INDEX IF NOT EXISTS idx_dating_applications_ledger_income_id
  ON core.dating_applications (ledger_income_id) WHERE ledger_income_id IS NOT NULL;

ALTER TABLE core.dating_events
  ADD COLUMN IF NOT EXISTS pnl_closed_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS pnl_snapshot JSONB NULL,
  ADD COLUMN IF NOT EXISTS nps_campaign_id UUID NULL REFERENCES core.nps_survey_campaigns(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_dating_events_nps_campaign_id
  ON core.dating_events (nps_campaign_id) WHERE nps_campaign_id IS NOT NULL;
