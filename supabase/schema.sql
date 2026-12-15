-- ============================================
-- RS Umbrella - Supabase Schema (Auth + Profiles)
-- Jalankan di SQL Editor Supabase (atau via migration)
-- ============================================

-- 1. Tabel profil pasien (1:1 dengan auth.users)
-- Jika tabel sudah ada (versi lama), tambahkan kolom username
alter table if exists public.profiles add column if not exists username text;
create unique index if not exists profiles_username_unique on public.profiles (username);

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique,
  full_name text,
  phone text,
  nik text,
  role text not null default 'patient',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- index untuk pencarian username
create index if not exists profiles_username_idx on public.profiles (username);

-- 2. Trigger: buat profil otomatis saat user baru register
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, role)
  values (
    new.id,
    new.raw_user_meta_data->>'username',
    'patient'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 3. RLS (Row Level Security)
alter table public.profiles enable row level security;

-- user hanya bisa lihat profil sendiri
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles
  for select
  using (auth.uid() = id);

-- user bisa update profil sendiri
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- insert ditangani trigger (service role), tapi izinkan self-insert fallback
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  with check (auth.uid() = id);

-- 4. updated_at auto
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute procedure public.touch_updated_at();

-- ============================================
-- Tabel users (custom) + hak akses untuk anon/authenticated
-- ============================================
create table if not exists public.users (
  id bigserial primary key,
  username varchar not null unique,
  password varchar not null,
  created_at timestamptz not null default now()
);

-- izinkan frontend (anon) insert & select ke tabel users
grant usage on schema public to anon, authenticated;
grant select, insert on public.users to anon, authenticated;
grant usage, select on sequence public.users_id_seq to anon, authenticated;

-- RLS (jika aktif) - izinkan insert/select untuk anon/authenticated (prototype)
alter table public.users enable row level security;
drop policy if exists "users_insert_all" on public.users;
create policy "users_insert_all"
  on public.users
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "users_select_all" on public.users;
create policy "users_select_all"
  on public.users
  for select
  to anon, authenticated
  using (true);

-- ============================================
-- Chat Sessions & Messages (persistensi riwayat chat AI)
-- ============================================

create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  title text default 'Percakapan Baru',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists chat_sessions_user_idx on public.chat_sessions (user_id);
create index if not exists chat_sessions_updated_idx on public.chat_sessions (updated_at desc);

create table if not exists public.chat_messages (
  id text primary key,
  session_id uuid not null references public.chat_sessions (id) on delete cascade,
  sender text not null check (sender in ('user', 'ai')),
  text text not null,
  timestamp text,
  is_error boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_session_idx on public.chat_messages (session_id, created_at);

alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;

-- sessions: boleh dikelola oleh pemilik atau sesi anonim (user_id is null)
drop policy if exists "chat_sessions_select" on public.chat_sessions;
create policy "chat_sessions_select"
  on public.chat_sessions
  for select
  to anon, authenticated
  using (user_id is null or user_id = auth.uid());

drop policy if exists "chat_sessions_insert" on public.chat_sessions;
create policy "chat_sessions_insert"
  on public.chat_sessions
  for insert
  to anon, authenticated
  with check (user_id is null or user_id = auth.uid());

drop policy if exists "chat_sessions_update" on public.chat_sessions;
create policy "chat_sessions_update"
  on public.chat_sessions
  for update
  to anon, authenticated
  using (user_id is null or user_id = auth.uid())
  with check (user_id is null or user_id = auth.uid());

drop policy if exists "chat_sessions_delete" on public.chat_sessions;
create policy "chat_sessions_delete"
  on public.chat_sessions
  for delete
  to anon, authenticated
  using (user_id is null or user_id = auth.uid());

-- messages: akses mengikuti kepemilikan sesi
drop policy if exists "chat_messages_select" on public.chat_messages;
create policy "chat_messages_select"
  on public.chat_messages
  for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.chat_sessions s
      where s.id = chat_messages.session_id
        and (s.user_id is null or s.user_id = auth.uid())
    )
  );

drop policy if exists "chat_messages_insert" on public.chat_messages;
create policy "chat_messages_insert"
  on public.chat_messages
  for insert
  to anon, authenticated
  with check (
    exists (
      select 1 from public.chat_sessions s
      where s.id = chat_messages.session_id
        and (s.user_id is null or s.user_id = auth.uid())
    )
  );

drop policy if exists "chat_messages_update" on public.chat_messages;
create policy "chat_messages_update"
  on public.chat_messages
  for update
  to anon, authenticated
  using (
    exists (
      select 1 from public.chat_sessions s
      where s.id = chat_messages.session_id
        and (s.user_id is null or s.user_id = auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.chat_sessions s
      where s.id = chat_messages.session_id
        and (s.user_id is null or s.user_id = auth.uid())
    )
  );

drop policy if exists "chat_messages_delete" on public.chat_messages;
create policy "chat_messages_delete"
  on public.chat_messages
  for delete
  to anon, authenticated
  using (
    exists (
      select 1 from public.chat_sessions s
      where s.id = chat_messages.session_id
        and (s.user_id is null or s.user_id = auth.uid())
    )
  );

grant select, insert, update, delete on public.chat_sessions to anon, authenticated;
grant select, insert, update, delete on public.chat_messages to anon, authenticated;

-- ============================================
-- Room Bookings (reservasi kamar rawat inap)
-- ============================================
create table if not exists public.room_bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique,
  patient_name text not null,
  phone text not null,
  room_class text not null,
  bed_id text,
  nights integer not null default 1,
  check_in date,
  notes text,
  total_amount bigint,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table public.room_bookings enable row level security;

drop policy if exists "room_bookings_insert_all" on public.room_bookings;
create policy "room_bookings_insert_all"
  on public.room_bookings
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "room_bookings_select_all" on public.room_bookings;
create policy "room_bookings_select_all"
  on public.room_bookings
  for select
  to anon, authenticated
  using (true);

grant select, insert on public.room_bookings to anon, authenticated;

-- ============================================
-- Medical Records (rekam medis digital pasien)
-- ============================================
create table if not exists public.medical_records (
  id uuid primary key default gen_random_uuid(),
  record_no text not null unique,
  patient_name text,
  patient_username text,
  visit_date date not null default current_date,
  doctor text,
  diagnosis text,
  lab text,
  status text not null default 'Selesai',
  created_at timestamptz not null default now()
);

alter table public.medical_records enable row level security;

drop policy if exists "medical_records_select_all" on public.medical_records;
create policy "medical_records_select_all"
  on public.medical_records
  for select
  to anon, authenticated
  using (true);

drop policy if exists "medical_records_insert_all" on public.medical_records;
create policy "medical_records_insert_all"
  on public.medical_records
  for insert
  to anon, authenticated
  with check (true);

grant select, insert on public.medical_records to anon, authenticated;

-- ============================================
-- Visit Requests (permintaan kunjungan dari halaman kontak)
-- ============================================
create table if not exists public.visit_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  patient_name text not null,
  phone text not null,
  service text not null,
  unit text,
  reason text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table public.visit_requests enable row level security;

drop policy if exists "visit_requests_insert_all" on public.visit_requests;
create policy "visit_requests_insert_all"
  on public.visit_requests
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "visit_requests_select_own" on public.visit_requests;
create policy "visit_requests_select_own"
  on public.visit_requests
  for select
  to anon, authenticated
  using (user_id is null or user_id = auth.uid());

grant select, insert on public.visit_requests to anon, authenticated;
-- ============================================
-- Role admin/user pada tabel users (custom)
-- ============================================
alter table if exists public.users add column if not exists role text not null default 'user';

-- Set admin manual (contoh):
-- update public.users set role = 'admin' where username = 'admin';

-- ============================================
-- Marketplace: products, carts, orders
-- ============================================
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique,
  category text,
  description text,
  price bigint not null default 0,
  stock integer not null default 0,
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  username text,
  product_id uuid references public.products (id) on delete cascade,
  qty integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (username, product_id)
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  username text,
  customer_name text,
  total_amount bigint not null default 0,
  status text not null default 'pending', -- pending | paid | failed | expired
  payment_method text default 'midtrans_snap',
  midtrans_token text,
  midtrans_redirect_url text,
  midtrans_transaction_status text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  product_name text,
  price bigint not null default 0,
  qty integer not null default 1,
  subtotal bigint not null default 0
);

alter table public.products enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- products: semua bisa baca produk aktif, admin kelola (untuk prototype izinkan insert/update anon/auth)
drop policy if exists "products_select_all" on public.products;
create policy "products_select_all" on public.products for select to anon, authenticated using (true);
drop policy if exists "products_write_all" on public.products;
create policy "products_write_all" on public.products for all to anon, authenticated using (true) with check (true);

-- cart/orders: prototype (longgarkan). Untuk produksi, batasi by auth.uid().
drop policy if exists "cart_items_all" on public.cart_items;
create policy "cart_items_all" on public.cart_items for all to anon, authenticated using (true) with check (true);
drop policy if exists "orders_all" on public.orders;
create policy "orders_all" on public.orders for all to anon, authenticated using (true) with check (true);
drop policy if exists "order_items_all" on public.order_items;
create policy "order_items_all" on public.order_items for all to anon, authenticated using (true) with check (true);

grant select, insert, update, delete on public.products to anon, authenticated;
grant select, insert, update, delete on public.cart_items to anon, authenticated;
grant select, insert, update, delete on public.orders to anon, authenticated;
grant select, insert, update, delete on public.order_items to anon, authenticated;

-- seed produk contoh
insert into public.products (name, slug, category, description, price, stock, image_url, is_active)
values
  ('Paracetamol 500mg', 'paracetamol-500mg', 'Demam & Nyeri', 'Meredakan demam dan nyeri ringan-sedang.', 15000, 100, 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=600&q=60', true),
  ('Ibuprofen 400mg', 'ibuprofen-400mg', 'Demam & Nyeri', 'Antiinflamasi untuk nyeri, demam, dan peradangan.', 28000, 80, 'https://images.unsplash.com/photo-1550572017-edd951aa8f72?auto=format&fit=crop&w=600&q=60', true),
  ('Oralit Sachet', 'oralit-sachet', 'Pencernaan', 'Mengganti cairan dan elektrolit saat diare/dehidrasi.', 5000, 200, 'https://images.unsplash.com/photo-1626716493137-b67fe9501e76?auto=format&fit=crop&w=600&q=60', true),
  ('Antasida DOEN', 'antasida-doen', 'Pencernaan', 'Meredakan maag, nyeri ulu hati, dan kembung.', 12000, 120, 'https://images.unsplash.com/photo-1631549916768-4119b2e5f926?auto=format&fit=crop&w=600&q=60', true),
  ('OBH Batuk Sirup', 'obh-batuk-sirup', 'Batuk & Flu', 'Meredakan batuk berdahak dan melegakan tenggorokan.', 25000, 90, 'https://images.unsplash.com/photo-1607619056574-7b8d3ee536b2?auto=format&fit=crop&w=600&q=60', true),
  ('Vitamin C 500mg', 'vitamin-c-500mg', 'Vitamin & Imun', 'Membantu menjaga daya tahan tubuh.', 30000, 150, 'https://images.unsplash.com/photo-1512069772995-ec65ed45afd6?auto=format&fit=crop&w=600&q=60', true),
  ('Cetirizine 10mg', 'cetirizine-10mg', 'Alergi', 'Meredakan gejala alergi seperti gatal, bersin, dan pilek alergi.', 18000, 100, 'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&w=600&q=60', true),
  ('Salep Antiseptik', 'salep-antiseptik', 'Luka & Kulit', 'Mencegah infeksi pada luka ringan.', 20000, 70, 'https://images.unsplash.com/photo-1563213126-a4273aed2016?auto=format&fit=crop&w=600&q=60', true)
on conflict (slug) do nothing;
