create table if not exists public.invitations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  public_token_hash text not null unique,
  client_token_hash text not null unique,
  page jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.rsvps (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations(id) on delete cascade,
  guest_name text not null,
  guest_email text not null,
  attendance text not null check (attendance in ('accepts', 'declines')),
  guest_count integer not null default 1 check (guest_count between 0 and 50),
  answers jsonb not null default '{}'::jsonb,
  message text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists rsvps_invitation_created_idx
  on public.rsvps (invitation_id, created_at desc);

alter table public.invitations enable row level security;
alter table public.rsvps enable row level security;

revoke all on public.invitations from anon, authenticated;
revoke all on public.rsvps from anon, authenticated;
grant all on public.invitations to service_role;
grant all on public.rsvps to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'invitation-media',
  'invitation-media',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;
