-- Allow staff to retain separate document records even when file contents are identical.
-- Storage paths and upload IDs remain unique; duplicate names are already handled by OneDrive rename.
drop index if exists public.documents_client_hash_unique;
