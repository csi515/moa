-- Add missing 'deposit' enum value to core.payment_method so retail POS deposit checkout succeeds.
ALTER TYPE core.payment_method ADD VALUE IF NOT EXISTS 'deposit';
