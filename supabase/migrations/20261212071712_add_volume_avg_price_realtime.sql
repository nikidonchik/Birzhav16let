/*
# Add volume, average entry price, and enable Realtime

1. Modified Tables
- `tokens`: new column `volume_coins` (numeric, default 0) — total Coins volume traded.
- `holdings`: new column `avg_price` (numeric, default 0) — weighted average buy price
  used to show profit/loss percent in the portfolio.
2. Functions
- `execute_trade` now also:
  - increases `tokens.volume_coins` by the Coins moved in every trade;
  - on buy, recalculates `holdings.avg_price` as the weighted average;
  - on sell, keeps `avg_price` (amount decreases).
3. Realtime
- Tables `tokens`, `trades`, `profiles`, `holdings` added to the supabase_realtime
  publication so all clients receive instant change events.
4. Security
- No policy changes; new columns are covered by existing table-level grants.
*/

ALTER TABLE tokens ADD COLUMN IF NOT EXISTS volume_coins numeric NOT NULL DEFAULT 0;
ALTER TABLE holdings ADD COLUMN IF NOT EXISTS avg_price numeric NOT NULL DEFAULT 0;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.tokens;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.trades;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.holdings;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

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
  v_avg numeric;
  v_price_after numeric;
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
    v_price_after := v_new_coin / v_new_token;
    UPDATE tokens
    SET coin_reserve = v_new_coin,
        token_reserve = v_new_token,
        volume_coins = tokens.volume_coins + p_coin_amount
    WHERE id = p_token_id;
    IF NOT v_is_bot THEN
      SELECT amount, avg_price INTO v_owned, v_avg
      FROM holdings WHERE profile_id = p_profile_id AND token_id = p_token_id FOR UPDATE;
      IF v_owned IS NULL THEN
        v_avg := v_price_after;
      ELSE
        v_avg := (v_owned * v_avg + v_token_out * v_price_after) / (v_owned + v_token_out);
      END IF;
      INSERT INTO holdings (profile_id, token_id, amount, avg_price)
      VALUES (p_profile_id, p_token_id, v_token_out, v_avg)
      ON CONFLICT (profile_id, token_id)
      DO UPDATE SET amount = holdings.amount + EXCLUDED.amount, avg_price = EXCLUDED.avg_price;
    END IF;
    INSERT INTO trades (token_id, trader_name, side, coin_amount, token_amount, price)
    VALUES (p_token_id, p_trader_name, 'buy', p_coin_amount, v_token_out, v_price_after);
    RETURN QUERY SELECT v_price_after, v_balance, p_coin_amount, v_token_out;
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
    v_price_after := v_new_coin / v_new_token;
    IF NOT v_is_bot THEN
      SELECT balance INTO v_balance FROM profiles WHERE id = p_profile_id FOR UPDATE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Профиль не найден';
      END IF;
      UPDATE profiles SET balance = balance + v_coin_out WHERE id = p_profile_id;
      v_balance := v_balance + v_coin_out;
      UPDATE holdings SET amount = amount - p_token_amount
      WHERE profile_id = p_profile_id AND token_id = p_token_id;
    END IF;
    UPDATE tokens
    SET coin_reserve = v_new_coin,
        token_reserve = v_new_token,
        volume_coins = tokens.volume_coins + v_coin_out
    WHERE id = p_token_id;
    INSERT INTO trades (token_id, trader_name, side, coin_amount, token_amount, price)
    VALUES (p_token_id, p_trader_name, 'sell', v_coin_out, p_token_amount, v_price_after);
    RETURN QUERY SELECT v_price_after, v_balance, v_coin_out, p_token_amount;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION execute_trade(uuid, uuid, text, numeric, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION execute_trade(uuid, uuid, text, numeric, numeric, text) TO anon, authenticated;
