-- ============================================================================
-- AlimaCare migration 007: restore the staff grant for doctor_workload()
--
-- Migration 001 revokes execute on public.doctor_workload() from authenticated
-- and grants only service_role. Migration 002 re-grants authenticated, but
-- re-applying 001 on a live database removes the grant again. The doctor
-- dashboard calls this RPC with the signed-in staff session, so authenticated
-- must be able to execute it.
--
-- The function is SECURITY DEFINER and filters on public.is_staff(), so a
-- signed-in non-staff user gets no rows. Idempotent.
-- ============================================================================

begin;

revoke all on function public.doctor_workload() from public, anon;
grant execute on function public.doctor_workload() to authenticated, service_role;

commit;
