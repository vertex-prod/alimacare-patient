-- ============================================================================
-- AlimaCare migration 009: SMS alerts to the patient's contact number
--
-- Records when the "you're next" and "it's your turn" texts were sent so each
-- one goes out at most once per visit. Run after 001-008. Idempotent.
-- ============================================================================

begin;

alter table public.patients
  add column if not exists sms_next_sent_at timestamptz,
  add column if not exists sms_called_sent_at timestamptz;

commit;
