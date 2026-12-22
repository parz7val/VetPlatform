-- =============================================================================
-- Harden Referential Integrity: Prevent Accidental Cascading Deletes (SEC-04)
-- Protects clinical and fiscal records (invoices, prescriptions, medical_records,
-- bookings, consultations) with ON DELETE RESTRICT.
-- =============================================================================

ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_vet_id_fkey;
ALTER TABLE public.invoices ADD CONSTRAINT invoices_vet_id_fkey FOREIGN KEY (vet_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;

ALTER TABLE public.prescriptions DROP CONSTRAINT IF EXISTS prescriptions_vet_id_fkey;
ALTER TABLE public.prescriptions ADD CONSTRAINT prescriptions_vet_id_fkey FOREIGN KEY (vet_id) REFERENCES public.profiles(id) ON DELETE RESTRICT;
ALTER TABLE public.prescriptions DROP CONSTRAINT IF EXISTS prescriptions_pet_id_fkey;
ALTER TABLE public.prescriptions ADD CONSTRAINT prescriptions_pet_id_fkey FOREIGN KEY (pet_id) REFERENCES public.pets(id) ON DELETE RESTRICT;

ALTER TABLE public.medical_records DROP CONSTRAINT IF EXISTS medical_records_pet_id_fkey;
ALTER TABLE public.medical_records ADD CONSTRAINT medical_records_pet_id_fkey FOREIGN KEY (pet_id) REFERENCES public.pets(id) ON DELETE RESTRICT;

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_pet_id_fkey;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_pet_id_fkey FOREIGN KEY (pet_id) REFERENCES public.pets(id) ON DELETE RESTRICT;

ALTER TABLE public.consultations DROP CONSTRAINT IF EXISTS consultations_pet_id_fkey;
ALTER TABLE public.consultations ADD CONSTRAINT consultations_pet_id_fkey FOREIGN KEY (pet_id) REFERENCES public.pets(id) ON DELETE RESTRICT;
