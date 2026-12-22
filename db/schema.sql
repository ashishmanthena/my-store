-- The store's three tables. Run it with:
--   docker compose exec -T db psql -U postgres -d store < db/schema.sql
-- Order matters: a table must exist before another one can point at it.

create table if not exists products (
  id              text primary key,
  name            text not null,
  brand           text not null,
  category        text not null,
  skin_types      text[] not null,          -- a list of words
  price           integer not null check (price >= 0), -- whole rupees
  size            text not null,
  form            text,                     -- how the pack is drawn; can be empty
  stock           integer not null check (stock >= 0),
  fragrance_free  boolean not null,
  key_ingredients text[] not null,
  description     text not null
);

create table if not exists orders (
  id             text primary key,
  customer_email text not null,
  product_id     text not null references products (id), -- must be a real product
  status         text not null check (status in ('placed', 'shipped', 'delivered', 'cancelled')),
  created_at     timestamptz not null default now()
);

create table if not exists tickets (
  id            serial primary key,         -- 1, 2, 3... filled in by Postgres
  name          text not null,
  email         text not null,
  order_id      text references orders (id), -- can be empty, but if given it must be a real order
  message       text not null,
  triage        jsonb,                      -- the checked form from the AI
  triage_status text not null default 'pending' check (triage_status in ('pending', 'done', 'failed')),
  created_at    timestamptz not null default now()
);
