-- F-16: a price request may go to J-Tech and one named shop, with the buyer's explicit permission (D-054).
-- Additive to 20261218000000_create_enquiry_requests.sql. NOT YET APPLIED: apply together with it after the
-- owner's go-ahead (PENDING P-01). The website sends named-shop requests only when NAMED_SHOPS=on.

alter table public.enquiry_requests
  drop constraint enquiry_requests_recipient_type_check;

alter table public.enquiry_requests
  add constraint enquiry_requests_recipient_type_check check (recipient_type in ('jtech', 'named_shop')),
  -- The shop's stable public code and the listing revision the buyer saw and agreed to.
  add column recipient_shop_id       text check (recipient_shop_id ~ '^[A-Z0-9][A-Z0-9-]{1,23}$'),
  add column recipient_shop_revision integer check (recipient_shop_revision >= 1),
  -- Evidence of the buyer's permission: the notice they read and when they sent it.
  add column share_notice_version    text check (share_notice_version ~ '^[a-z0-9-]{1,40}$'),
  add column share_granted_at        timestamptz,
  -- A named shop always carries all four; a direct request carries none.
  add constraint enquiry_requests_named_shop_fields check (
    (recipient_type = 'named_shop') = (recipient_shop_id is not null)
    and (recipient_shop_id is null) = (recipient_shop_revision is null)
    and (recipient_shop_id is null) = (share_notice_version is null)
    and (recipient_shop_id is null) = (share_granted_at is null)
  ),
  -- Only a price request may go to a named shop; video and visit requests go to J-Tech.
  add constraint enquiry_requests_named_shop_price check (recipient_type = 'jtech' or intent = 'price');
