-- KhoFile — cấu trúc dữ liệu trên Supabase
-- Chạy toàn bộ file này trong SQL Editor của dự án Supabase (một lần).
-- Tài khoản đăng ký đầu tiên sẽ tự động được cấp quyền quản trị.

create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  owner_name text not null default 'Thành viên',
  name text not null,
  size bigint not null default 0,
  mime text not null default 'application/octet-stream',
  storage_path text not null,
  is_public boolean not null default true,
  downloads bigint not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists files_owner_id_idx on public.files (owner_id);
create index if not exists files_public_created_idx on public.files (is_public, created_at desc);

-- Hồ sơ người dùng và quyền quản trị.
-- Quyền nằm ở bảng này chứ không nằm trong metadata do trình duyệt gửi lên,
-- nên người dùng không thể tự cấp quyền cho mình.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'Thành viên',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

-- Chỉ một quản trị viên duy nhất trong toàn hệ thống.
create unique index if not exists profiles_single_admin_idx on public.profiles (is_admin) where is_admin;

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (id = auth.uid());

-- Tạo hồ sơ ngay khi có tài khoản mới. Tài khoản đầu tiên nhận quyền quản trị.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  display_name text := coalesce(
    new.raw_user_meta_data->>'full_name',
    split_part(coalesce(new.email, ''), '@', 1),
    'Thành viên'
  );
begin
  insert into public.profiles (id, name, is_admin)
  values (new.id, display_name, not exists (select 1 from public.profiles where is_admin));
  return new;
exception
  when unique_violation then
    -- Hai người đăng ký cùng lúc: người đến sau không nhận quyền quản trị.
    insert into public.profiles (id, name, is_admin)
    values (new.id, display_name, false);
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Tài khoản đã có sẵn trước khi chạy file này: thêm hồ sơ, cấp quyền cho tài khoản cũ nhất.
insert into public.profiles (id, name, is_admin)
select u.id,
       coalesce(u.raw_user_meta_data->>'full_name', split_part(coalesce(u.email, ''), '@', 1), 'Thành viên'),
       false
  from auth.users u
 where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

update public.profiles
   set is_admin = true
 where id = (select id from public.profiles order by created_at asc, id asc limit 1)
   and not exists (select 1 from public.profiles where is_admin);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false);
$$;

grant execute on function public.is_admin() to authenticated;

-- Quyền trên bảng files
alter table public.files enable row level security;

-- Ai cũng đọc được thông tin của file công khai (để trang chủ hiển thị danh sách).
-- File riêng tư chỉ chủ sở hữu đọc được.
drop policy if exists "files_select" on public.files;
create policy "files_select" on public.files
  for select to anon, authenticated
  using (is_public or owner_id = auth.uid());

drop policy if exists "files_insert" on public.files;
create policy "files_insert" on public.files
  for insert to authenticated
  with check (owner_id = auth.uid());

drop policy if exists "files_update" on public.files;
create policy "files_update" on public.files
  for update to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

-- Chủ sở hữu xóa được file của mình. Quản trị viên xóa được file công khai của người khác.
drop policy if exists "files_delete" on public.files;
create policy "files_delete" on public.files
  for delete to authenticated
  using (owner_id = auth.uid() or (is_public and public.is_admin()));

-- Tăng bộ đếm lượt tải mà không cần quyền sửa bản ghi của người khác.
create or replace function public.increment_download(file_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.files
     set downloads = downloads + 1
   where id = file_id
     and (is_public or owner_id = auth.uid());
end;
$$;

grant execute on function public.increment_download(uuid) to authenticated;

-- Kho lưu trữ file: riêng tư, chỉ thành viên đăng nhập mới tải được.
insert into storage.buckets (id, name, public, file_size_limit)
values ('files', 'files', false, 52428800)
on conflict (id) do update set file_size_limit = excluded.file_size_limit;

drop policy if exists "storage_read" on storage.objects;
create policy "storage_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'files'
    and exists (
      select 1
        from public.files f
       where f.storage_path = storage.objects.name
         and (f.is_public or f.owner_id = auth.uid())
    )
  );

drop policy if exists "storage_insert" on storage.objects;
create policy "storage_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "storage_delete" on storage.objects;
create policy "storage_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'files'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or exists (
        select 1
          from public.files f
         where f.storage_path = storage.objects.name
           and f.is_public
           and public.is_admin()
      )
    )
  );
