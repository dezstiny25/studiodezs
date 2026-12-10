create table if not exists public.site_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.site_content (
  id text primary key default 'primary' check (id = 'primary'),
  projects jsonb,
  contacts jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create table if not exists public.site_inquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null default '',
  company text not null default '',
  service text not null,
  event_date date,
  location text not null default '',
  budget text not null default '',
  message text not null,
  status text not null default 'new' check (status in ('new', 'read')),
  created_at timestamptz not null default now()
);

create index if not exists site_inquiries_created_idx
  on public.site_inquiries (created_at desc);
create index if not exists site_inquiries_status_created_idx
  on public.site_inquiries (status, created_at desc);

alter table public.site_admins enable row level security;
alter table public.site_content enable row level security;
alter table public.site_inquiries enable row level security;

revoke all on public.site_admins from anon, authenticated;
revoke all on public.site_content from anon, authenticated;
revoke all on public.site_inquiries from anon, authenticated;
grant all on public.site_admins to service_role;
grant all on public.site_content to service_role;
grant all on public.site_inquiries to service_role;
