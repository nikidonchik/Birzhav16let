/*
# Add holdings table and update execute_trade

1. New Tables
- `holdings` — how many tokens of each token each profile owns:
  - `profile_id` (uuid, references profiles, on delete cascade)
  - `token_id` (uuid, references tokens, on delete cascade)
  - `amount` (numeric, not null, default 0)
  - Primary key (profile_id, token_id).
2. Modified
- `execute_trade` now maintains holdings for user trades (not bots):
  buys credit tokens, sells debit them (and reject selling more than owned).
3. Security
- RLS enabled on holdings; anon + authenticated policies (public game, no sign-in).
- Grants SELECT/INSERT/UPDATE to anon + authenticated (the RPC is SECURITY DEFINER,
  grants are for direct client reads of own holdings).
*/

CREATE TABLE IF NOT EXISTS holdings (
  profile_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  token_id uuid NOT NULL REFERENCES tokens(id) ON DELETE CASCADE,
  amount numeric NOT NULL DEFAULT 0,
  PRIMARY KEY (profile_id, token_id)
);

ALTER TABLE holdings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON holdings TO anon, authenticated;

DROP POLICY IF EXISTS "holdings_select" ON holdings;
CREATE POLICY "holdings_select" ON holdings FOR SELECT
TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "holdings_insert" ON holdings;
CREATE POLICY "holdings_insert" ON holdings FOR INSERT
TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "holdings_update" ON holdings;
CREATE POLICY "holdings_update" ON holdings FOR UPDATE
TO anon, authenticated USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION execute_trade(
  p_token_id uuid,
  p_profile_id uuid,
  p_side text,
  p_coin_amount numeric,
  p_token_amount numeric,
  p_trader_name text
) RETURNS TABLE (new_price numeric, new_balance numeric, coin_delta numeric, token_delta numeric)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_token tokens;
  v_k numeric;
  v_new_coin numeric;
  v_new_token numeric;
  v_coin_out numeric;
  v_token_out numeric;
  v_balance numeric;
  v_owned numeric;
  v_is_bot boolean;
BEGIN
  IF p_side NOT IN ('buy', 'sell') THEN
    RAISE EXCEPTION 'Неверный тип сделки';
  END IF;

  SELECT * INTO v_token FROM tokens WHERE id = p_token_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Токен не найден';
  END IF;

  v_is_bot := p_profile_id IS NULL;
  v_k := v_token.coin_reserve * v_token.token_reserve;

  IF p_side = 'buy' THEN
    IF p_coin_amount IS NULL OR p_coin_amount <= 0 THEN
      RAISE EXCEPTION 'Введите сумму покупки';
    END IF;
    IF NOT v_is_bot THEN
      SELECT balance INTO v_balance FROM profiles WHERE id = p_profile_id FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Профиль не найден';
      END IF;
      IF v_balance < p_coin_amount THEN
        RAISE EXCEPTION 'Недостаточно Coins';
      END IF;
      UPDATE profiles SET balance = balance - p_coin_amount WHERE id = p_profile_id;
      v_balance := v_balance - p_coin_amount;
    ELSE
      v_balance := NULL;
    END IF;
    v_new_coin := v_token.coin_reserve + p_coin_amount;
    v_new_token := v_k / v_new_coin;
    v_token_out := v_token.token_reserve - v_new_token;
    UPDATE tokens
    SET coin_reserve = v_new_coin, token_reserve = v_new_token
    WHERE id = p_token_id;
    IF NOT v_is_bot THEN
      INSERT INTO holdings (profile_id, token_id, amount) VALUES (p_profile_id, p_token_id, v_token_out)
      ON CONFLICT (profile_id, token_id) DO UPDATE SET amount = holdings.amount + EXCLUDED.amount;
    END IF;
    INSERT INTO trades (token_id, trader_name, side, coin_amount, token_amount, price)
    VALUES (p_token_id, p_trader_name, 'buy', p_coin_amount, v_token_out, v_new_coin / v_new_token);
    RETURN QUERY SELECT v_new_coin / v_new_token, v_balance, p_coin_amount, v_token_out;
  ELSE
    IF p_token_amount IS NULL OR p_token_amount <= 0 THEN
      RAISE EXCEPTION 'Введите количество токенов';
    END IF;
    IF NOT v_is_bot THEN
      SELECT amount INTO v_owned FROM holdings WHERE profile_id = p_profile_id AND token_id = p_token_id FOR UPDATE;
      IF v_owned IS NULL OR v_owned < p_token_amount THEN
        RAISE EXCEPTION 'Недостаточно токенов для продажи';
      END IF;
    END IF;
    v_new_token := v_token.token_reserve + p_token_amount;
    v_new_coin := v_k / v_new_token;
    v_coin_out := v_token.coin_reserve - v_new_coin;
    IF NOT v_is_bot THEN
      SELECT balance INTO v_balance FROM profiles WHERE id = p_profile_id FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Профиль не найден';
      END IF;
      UPDATE profiles SET balance = balance + v_coin_out WHERE id = p_profile_id;
      v_balance := v_balance + v_coin_out;
      UPDATE holdings SET amount = amount - p_token_amount
      WHERE profile_id = p_profile_id AND token_id = p_token_id;
    ELSE
      v_balance := NULL;
    END IF;
    UPDATE tokens
    SET coin_reserve = v_new_coin, token_reserve = v_new_token
    WHERE id = p_token_id;
    INSERT INTO trades (token_id, trader_name, side, coin_amount, token_amount, price)
    VALUES (p_token_id, p_trader_name, 'sell', v_coin_out, p_token_amount, v_new_coin / v_new_token);
    RETURN QUERY SELECT v_new_coin / v_new_token, v_balance, v_coin_out, p_token_amount;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION execute_trade(uuid, uuid, text, numeric, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION execute_trade(uuid, uuid, text, numeric, numeric, text) TO anon, authenticated;
