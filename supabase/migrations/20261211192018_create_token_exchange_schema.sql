/*
# Create token exchange schema (profiles, tokens, trades)

1. New Tables
- `profiles` — game profiles, one per Telegram user id (or guest session):
  - `id` (uuid, primary key)
  - `telegram_id` (text, unique, not null) — stable key: Telegram user id string or `guest:xxx`
  - `username` (text) — display name
  - `balance` (numeric, Coins balance, default 5000)
  - `created_at` (timestamptz)
- `tokens` — user-created tradeable tokens:
  - `id` (uuid, primary key)
  - `creator_id` (uuid, references profiles, on delete set null)
  - `name` (text, not null)
  - `ticker` (text, not null)
  - `emoji` (text, not null, default '🪙')
  - `coin_reserve` (numeric, default 10000) — Coins side of the pool
  - `token_reserve` (numeric, default 1000000) — token side of the pool
  - `created_at` (timestamptz)
- `trades` — every trade, used to build candle history:
  - `id` (uuid, primary key)
  - `token_id` (uuid, not null, references tokens, on delete cascade)
  - `trader_name` (text) — display name of trader/bot
  - `side` (text, 'buy' | 'sell' | 'genesis')
  - `coin_amount` (numeric, not null) — Coins moved
  - `token_amount` (numeric, not null) — tokens moved
  - `price` (numeric, not null) — price after the trade
  - `created_at` (timestamptz)
  - Index on (token_id, created_at) for chart history queries.
2. Security
- Enable RLS on all tables.
- Shared public game with no sign-in: policies allow anon + authenticated with USING(true)/WITH CHECK(true), documented as intentionally public.
- Grant minimal CRUD to anon + authenticated.
- Unique index on profiles.telegram_id for idempotent profile creation.
*/

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id text UNIQUE NOT NULL,
  username text,
  balance numeric NOT NULL DEFAULT 5000,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  creator_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  name text NOT NULL,
  ticker text NOT NULL,
  emoji text NOT NULL DEFAULT '🪙',
  coin_reserve numeric NOT NULL DEFAULT 10000,
  token_reserve numeric NOT NULL DEFAULT 1000000,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tokens_created_at ON tokens (created_at DESC);

CREATE TABLE IF NOT EXISTS trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_id uuid NOT NULL REFERENCES tokens(id) ON DELETE CASCADE,
  trader_name text,
  side text NOT NULL CHECK (side IN ('buy', 'sell', 'genesis')),
  coin_amount numeric NOT NULL,
  token_amount numeric NOT NULL,
  price numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_trades_token_time ON trades (token_id, created_at);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE trades ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON profiles TO anon, authenticated;
GRANT SELECT, INSERT ON tokens TO anon, authenticated;
GRANT SELECT ON trades TO anon, authenticated;

DROP POLICY IF EXISTS "profiles_select" ON profiles;
CREATE POLICY "profiles_select" ON profiles FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "profiles_insert" ON profiles;
CREATE POLICY "profiles_insert" ON profiles FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "profiles_update" ON profiles;
CREATE POLICY "profiles_update" ON profiles FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "tokens_select" ON tokens;
CREATE POLICY "tokens_select" ON tokens FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "tokens_insert" ON tokens;
CREATE POLICY "tokens_insert" ON tokens FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "trades_select" ON trades;
CREATE POLICY "trades_select" ON trades FOR SELECT
TO anon, authenticated USING (token_id IN (SELECT id FROM tokens));

DROP POLICY IF EXISTS "trades_insert" ON trades;
CREATE POLICY "trades_insert" ON trades FOR INSERT
TO anon, authenticated WITH CHECK (true);
