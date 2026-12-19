-- Guest requests from request API v2 (D-044, D-046). Additive: public.enquiries is untouched.
-- Written only by the Go API with the server-side secret key; never readable from browsers.
-- During the pilot the Supabase dashboard is the protected staff work list (status, assignee, next_action).
-- Applied to the live project on 2026-12-19 with the owner's go-ahead (D-058, CH-006).

create table public.enquiry_requests (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),
  -- Public reference shown on the receipt: locates a case for a person, grants no access.
  reference           text not null constraint enquiry_requests_reference_unique unique
                        check (reference ~ '^JT-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$'),
  -- SHA-256 of the browser's Idempotency-Key (the key itself is never stored) and of key + payload.
  idem_key_hash       text not null constraint enquiry_requests_idem_key_unique unique check (idem_key_hash ~ '^[0-9a-f]{64}$'),
  fingerprint         text not null check (fingerprint ~ '^[0-9a-f]{64}$'),

  intent              text not null check (intent in ('price', 'video', 'visit', 'help')),
  product_id          text check (product_id in ('embroidery', 'stylish-stitcher', 'traditional')),
  variant             text check (variant in ('head', 'set')),
  locale              text not null check (locale in ('en-IN', 'kn-IN')),
  place_town          text check (char_length(place_town) between 2 and 55),
  place_pin           text check (place_pin ~ '^[1-9][0-9]{5}$'),
  phone               text not null check (phone ~ '^[6-9][0-9]{9}$'),
  reply               text not null check (reply in ('call', 'wa')),
  recipient_type      text not null check (recipient_type in ('jtech')), -- 'named_shop' arrives with F-16
  introduction_source text check (introduction_source in ('qr_confirmed', 'manual')),
  introduction_text   text check (char_length(introduction_text) between 1 and 55),
  help_topic          text check (help_topic in ('household', 'repair', 'supply', 'lessons', 'design', 'trade', 'other')),
  note                text check (char_length(note) <= 300),
  -- The reply notice the buyer saw when sending: the evidence for J-Tech replying by the chosen channel.
  notice_version      text not null check (notice_version ~ '^[a-z0-9-]{1,40}$'),

  -- Staff register (handoff SERVICES §4). Set by staff in the dashboard, never by the website.
  status              text not null default 'received'
                        check (status in ('received', 'assigned', 'in_progress', 'waiting_customer', 'resolved', 'closed', 'withdrawn', 'cancelled')),
  assignee            text,
  next_action         text,
  next_due            timestamptz,
  outcome_note        text,
  version             integer not null default 1,

  constraint enquiry_requests_one_place check ((place_town is null) <> (place_pin is null)),
  constraint enquiry_requests_sales_product check (intent = 'help' or product_id is not distinct from 'embroidery'),
  constraint enquiry_requests_variant_product check (variant is null or product_id = 'traditional'),
  constraint enquiry_requests_help_topic check ((intent = 'help') = (help_topic is not null)),
  constraint enquiry_requests_note_help check (note is null or intent = 'help'),
  constraint enquiry_requests_intro_pair check ((introduction_source is null) = (introduction_text is null))
);

comment on table public.enquiry_requests is
  'Guest price/demo/visit/help requests (request API v2). Personal data: deleted after 90 days by cron job delete-old-enquiry-requests. Staff work list during the pilot.';

create index enquiry_requests_created_at_idx on public.enquiry_requests (created_at);
create index enquiry_requests_status_idx on public.enquiry_requests (status, created_at);

alter table public.enquiry_requests enable row level security;
revoke all on public.enquiry_requests from anon, authenticated;

-- Retention mirrors public.enquiries (D-030). Owner to confirm the period before launch (handoff SERVICES §4).
select cron.schedule(
  'delete-old-enquiry-requests',
  '35 2 * * *',
  $$delete from public.enquiry_requests where created_at < now() - interval '90 days'$$
);
