-- ============================================================================
-- 0012_room_types.sql
-- Bảng room_types lưu thông tin hiển thị & bảng giá theo loại phòng cho web FE,
-- liên kết 1-nhiều với bảng units (units.room_type_id -> room_types.id).
-- ============================================================================

create table if not exists public.room_types (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null default public.current_workspace_id()
    references public.workspaces (id) on delete cascade,
  slug text not null,
  ten text not null,
  phu text not null default '',
  img text not null default '',
  alt text not null default '',
  tien_ich jsonb not null default '[]'::jsonb,
  rows jsonb not null default '[]'::jsonb,
  luu_tru text not null default '',
  video jsonb not null default '[]'::jsonb,
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, slug)
);

create index if not exists room_types_workspace_idx on public.room_types (workspace_id);

alter table public.units
  add column if not exists room_type_id uuid references public.room_types (id) on delete set null;

create index if not exists units_room_type_idx on public.units (room_type_id);

-- RLS cho room_types
alter table public.room_types enable row level security;

drop policy if exists "room_types_select" on public.room_types;
create policy "room_types_select" on public.room_types
  for select using (workspace_id = public.current_workspace_id());

drop policy if exists "room_types_admin_all" on public.room_types;
create policy "room_types_admin_all" on public.room_types
  for all using (workspace_id = public.current_workspace_id() and public.is_admin())
  with check (workspace_id = public.current_workspace_id() and public.is_admin());

-- Seed 5 loại phòng cho workspace mặc định (Trên Tầng Mây)
do $$
declare
  ws uuid := '00000000-0000-0000-0000-000000000001';
  rt_view uuid;
  rt_cay uuid;
  rt_nhago uuid;
  rt_don uuid;
  rt_bungalow uuid;
begin
  if exists (select 1 from public.workspaces where id = ws) then
    insert into public.room_types (workspace_id, slug, ten, phu, img, alt, tien_ich, rows, luu_tru, video, sort_order)
    values (
      ws,
      'view-3-mat-kinh',
      'Phòng view 3 mặt kính',
      'Giường sát kính, mở rèm là ngắm mây · WC bên ngoài phòng',
      '/trang-chu-img/view-3-mat-kinh.webp',
      'Bé ngồi trên giường nhìn biển mây qua vách kính phòng view 3 mặt kính',
      '["Ba mặt là kính, giường sát kính: sáng mở rèm là ngắm mây ngay tại giường","Nhà vệ sinh bên ngoài phòng"]'::jsonb,
      '[{"nhan":"Mỗi người","thuong":800000,"cuoiTuan":900000}]'::jsonb,
      '900.000đ/phòng',
      '["video-2","video-3","video-4"]'::jsonb,
      1
    )
    on conflict (workspace_id, slug) do nothing;

    insert into public.room_types (workspace_id, slug, ten, phu, img, alt, tien_ich, rows, luu_tru, video, sort_order)
    values (
      ws,
      'nha-go-tren-cay',
      'Nhà gỗ trên cây',
      'Nhà gỗ dựng trên cây, riêng tư, mát · WC bên ngoài',
      '/trang-chu-img/nha-go-tren-cay.webp',
      'Nhà gỗ trên cây có cầu thang và ban công gỗ',
      '["Căn nhà gỗ dựng trên cây, có ban công gỗ","Nhà vệ sinh bên ngoài"]'::jsonb,
      '[{"nhan":"Mỗi người","thuong":700000,"cuoiTuan":800000}]'::jsonb,
      '800.000đ/căn',
      '[]'::jsonb,
      2
    )
    on conflict (workspace_id, slug) do nothing;

    insert into public.room_types (workspace_id, slug, ten, phu, img, alt, tien_ich, rows, luu_tru, video, sort_order)
    values (
      ws,
      'nha-go',
      'Nhà gỗ',
      'Nhà gỗ chữ A, ban công 2 ghế nhìn ra đồi · WC bên ngoài',
      '/trang-chu-img/nha-go-chu-a.webp',
      'Nhà gỗ chữ A giữa vườn cây',
      '["Nhà gỗ chữ A dưới đất, ban công có 2 ghế nhìn ra đồi","Nhà vệ sinh bên ngoài"]'::jsonb,
      '[{"nhan":"Mỗi người","thuong":700000,"cuoiTuan":800000}]'::jsonb,
      '800.000đ/căn',
      '[]'::jsonb,
      3
    )
    on conflict (workspace_id, slug) do nothing;

    insert into public.room_types (workspace_id, slug, ten, phu, img, alt, tien_ich, rows, luu_tru, video, sort_order)
    values (
      ws,
      'phong-don',
      'Phòng đơn',
      '2 ban công, WC riêng, máy lạnh, rất riêng tư',
      '/trang-chu-img/phong-don-z.webp',
      'Phòng đơn có giường lớn, vách kính và ban công',
      '["2 ban công","Nhà vệ sinh riêng","Máy lạnh","Rất riêng tư"]'::jsonb,
      '[{"nhan":"Mỗi người","thuong":900000,"cuoiTuan":1000000}]'::jsonb,
      '1.000.000đ/căn',
      '["video-1","video-2"]'::jsonb,
      4
    )
    on conflict (workspace_id, slug) do nothing;

    insert into public.room_types (workspace_id, slug, ten, phu, img, alt, tien_ich, rows, luu_tru, video, sort_order)
    values (
      ws,
      'bungalow',
      'Bungalow nguyên căn',
      '2 – 8 người · 2 phòng ngủ, 1 WC, 1 nhà tắm, máy lạnh · cứ 4 người tặng 1 lẩu gà hoặc lẩu Thái',
      '/trang-chu-img/bungalow.webp',
      'Khách ngồi trên nệm trong bungalow gỗ ngắm bình minh trên biển mây',
      '["Sức chứa 2 – 8 người, thuê nguyên căn","2 phòng ngủ, 1 nhà vệ sinh, 1 nhà tắm","1 máy lạnh","Cứ 4 người home tặng 1 lẩu gà hoặc lẩu Thái"]'::jsonb,
      '[{"nhan":"2 – 3 người","thuong":900000,"cuoiTuan":1000000},{"nhan":"4 – 5 người","thuong":800000,"cuoiTuan":900000},{"nhan":"6 người trở lên","thuong":700000,"cuoiTuan":800000}]'::jsonb,
      '1.500.000đ/căn',
      '["video-1","video-2"]'::jsonb,
      5
    )
    on conflict (workspace_id, slug) do nothing;

    select id into rt_view from public.room_types where workspace_id = ws and slug = 'view-3-mat-kinh';
    select id into rt_cay from public.room_types where workspace_id = ws and slug = 'nha-go-tren-cay';
    select id into rt_nhago from public.room_types where workspace_id = ws and slug = 'nha-go';
    select id into rt_don from public.room_types where workspace_id = ws and slug = 'phong-don';
    select id into rt_bungalow from public.room_types where workspace_id = ws and slug = 'bungalow';

    update public.units set room_type_id = rt_view     where workspace_id = ws and room_type_id is null and name ilike 'Phòng View%';
    update public.units set room_type_id = rt_cay      where workspace_id = ws and room_type_id is null and name ilike 'Nhà Trên Cây%';
    update public.units set room_type_id = rt_nhago    where workspace_id = ws and room_type_id is null and name ilike 'Nhà Gỗ%';
    update public.units set room_type_id = rt_don      where workspace_id = ws and room_type_id is null and name ilike 'Phòng Đơn%';
    update public.units set room_type_id = rt_bungalow where workspace_id = ws and room_type_id is null and name ilike 'Bungalow%';
  end if;
end $$;
