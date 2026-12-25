create or replace function public.delete_maintenance_child_folder(p_folder_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent_id bigint;
  v_form_ids bigint[];
  v_storage_urls text[] := array[]::text[];
  v_col_urls text[] := array[]::text[];
  v_col text;
begin
  select parent_id
  into v_parent_id
  from public.maintenance_folders
  where id = p_folder_id;

  if v_parent_id is null then
    raise exception 'Thư mục % không phải thư mục con.', p_folder_id;
  end if;

  select coalesce(array_agg(id), array[]::bigint[])
  into v_form_ids
  from public.maintenance_forms
  where folder_id = p_folder_id or sub_folder_id = p_folder_id;

  if exists (
    select 1
    from public.tasks
    where maintenance_form_id::bigint = any(v_form_ids)
  ) then
    if not exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'tasks'
        and column_name = 'maintenance_form_id'
        and is_nullable = 'YES'
    ) then
      raise exception 'Có task đang tham chiếu biểu mẫu trong thư mục con. Không thể đặt maintenance_form_id về NULL an toàn.';
    end;

    update public.tasks
    set maintenance_form_id = null
    where maintenance_form_id::bigint = any(v_form_ids);
  end if;

  if exists (
    select 1
    from public.tasks
    where maintenance_system_id::bigint = p_folder_id
  ) then
    if not exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'tasks'
        and column_name = 'maintenance_system_id'
        and is_nullable = 'YES'
    ) then
      raise exception 'Có task đang tham chiếu thư mục con. Không thể đặt maintenance_system_id về NULL an toàn.';
    end;

    update public.tasks
    set maintenance_system_id = null
    where maintenance_system_id::bigint = p_folder_id;
  end if;

  foreach v_col in array array[
    'evidence_url',
    'technician_signature_url',
    'lead_tech_signature_url',
    'partner_signature_url',
    'pdf_file_url'
  ] loop
    if exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'form_submissions'
        and column_name = v_col
    ) then
      execute format(
        'select coalesce(array_agg(distinct btrim(v)), array[]::text[])
         from (
           select unnest(string_to_array(%1$I::text, E''\n'')) as v
           from public.form_submissions
           where form_id = any($1)
         ) s
      , v_col)
      using v_form_ids
      into v_col_urls;
      v_storage_urls := v_storage_urls || v_col_urls;
    end if;
  end loop;

  delete from public.form_submissions where form_id = any(v_form_ids);
  delete from public.form_questions where form_id = any(v_form_ids);
  delete from public.maintenance_forms where id = any(v_form_ids);
  delete from public.maintenance_folders where id = p_folder_id;

  return jsonb_build_object(
    'deleted_folder_id', p_folder_id,
    'deleted_form_count', coalesce(array_length(v_form_ids, 1), 0),
    'storage_urls', to_jsonb(v_storage_urls)
  );
end;
$$;

create or replace function public.delete_maintenance_parent_folder(p_folder_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parent_id bigint;
  v_folder_ids bigint[];
  v_form_ids bigint[];
  v_storage_urls text[] := array[]::text[];
  v_col_urls text[] := array[]::text[];
  v_col text;
  v_folder record;
begin
  select parent_id
  into v_parent_id
  from public.maintenance_folders
  where id = p_folder_id;

  if v_parent_id is not null then
    raise exception 'Thư mục % không phải thư mục cha.', p_folder_id;
  end if;

  with recursive folder_tree(id, parent_id, depth) as (
    select f.id, f.parent_id, 0
    from public.maintenance_folders f
    where f.id = p_folder_id
    union all
    select f.id, f.parent_id, ft.depth + 1
    from public.maintenance_folders f
    join folder_tree ft on f.parent_id = ft.id
  )
  select coalesce(array_agg(id), array[]::bigint[])
  into v_folder_ids
  from folder_tree;

  select coalesce(array_agg(id), array[]::bigint[])
  into v_form_ids
  from public.maintenance_forms
  where folder_id = any(v_folder_ids)
     or sub_folder_id = any(v_folder_ids);

  if exists (
    select 1
    from public.tasks
    where maintenance_form_id::bigint = any(v_form_ids)
  ) then
    if not exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'tasks'
        and column_name = 'maintenance_form_id'
        and is_nullable = 'YES'
    ) then
      raise exception 'Có task đang tham chiếu biểu mẫu trong thư mục cha hoặc thư mục con. Không thể đặt maintenance_form_id về NULL an toàn.';
    end;

    update public.tasks
    set maintenance_form_id = null
    where maintenance_form_id::bigint = any(v_form_ids);
  end if;

  if exists (
    select 1
    from public.tasks
    where maintenance_system_id::bigint = any(v_folder_ids)
  ) then
    if not exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'tasks'
        and column_name = 'maintenance_system_id'
        and is_nullable = 'YES'
    ) then
      raise exception 'Có task đang tham chiếu thư mục cha hoặc thư mục con. Không thể đặt maintenance_system_id về NULL an toàn.';
    end;

    update public.tasks
    set maintenance_system_id = null
    where maintenance_system_id::bigint = any(v_folder_ids);
  end if;

  foreach v_col in array array[
    'evidence_url',
    'technician_signature_url',
    'lead_tech_signature_url',
    'partner_signature_url',
    'pdf_file_url'
  ] loop
    if exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'form_submissions'
        and column_name = v_col
    ) then
      execute format(
        'select coalesce(array_agg(distinct btrim(v)), array[]::text[])
         from (
           select unnest(string_to_array(%1$I::text, E''\n'')) as v
           from public.form_submissions
           where form_id = any($1)
         ) s
      , v_col)
      using v_form_ids
      into v_col_urls;
      v_storage_urls := v_storage_urls || v_col_urls;
    end if;
  end loop;

  delete from public.form_submissions where form_id = any(v_form_ids);
  delete from public.form_questions where form_id = any(v_form_ids);
  delete from public.maintenance_forms where id = any(v_form_ids);

  with recursive folder_tree(id, parent_id, depth) as (
    select f.id, f.parent_id, 0
    from public.maintenance_folders f
    where f.id = p_folder_id
    union all
    select f.id, f.parent_id, ft.depth + 1
    from public.maintenance_folders f
    join folder_tree ft on f.parent_id = ft.id
  )
  for v_folder in
    select id, depth
    from folder_tree
    order by depth desc
  loop
    delete from public.maintenance_folders where id = v_folder.id;
  end loop;

  return jsonb_build_object(
    'deleted_folder_id', p_folder_id,
    'deleted_form_count', coalesce(array_length(v_form_ids, 1), 0),
    'deleted_child_count', greatest(coalesce(array_length(v_folder_ids, 1), 0) - 1, 0),
    'storage_urls', to_jsonb(v_storage_urls)
  );
end;
$$;

grant execute on function public.delete_maintenance_child_folder(bigint) to authenticated;
grant execute on function public.delete_maintenance_parent_folder(bigint) to authenticated;
