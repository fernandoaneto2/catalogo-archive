create policy products_files_admin_select on storage.objects for select to authenticated
  using (bucket_id = 'products' and public.is_admin());
