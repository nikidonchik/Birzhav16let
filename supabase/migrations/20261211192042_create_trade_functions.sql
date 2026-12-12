/*
# Create create_token and execute_trade functions

1. Functions (SECURITY DEFINER so all role checks happen server-side atomically):
- `create_token(p_profile_id uuid, p_name text, p_ticker text, p_emoji text)`
  Checks balance >= 100, deducts 100 Coins, creates a token with the default
  pool (10000 Coins / 1000000 Tokens) and writes the genesis trade at 0.01.
  Returns the new token id.
- `execute_trade(p_token_id uuid, p_profile_id uuid, p_side text, p_coin_amount numeric, p_token_amount numeric, p_trader_name text)`
  Constant-product (x*y=k) trade. For 'buy', p_coin_amount is Coins spent;
  for 'sell', p_token_amount is tokens sold. When p_profile_id is null the
  trade is a bot trade: no balance check or balance update.
  Returns new_price, new_balance, coin_delta, token_delta.
2. Security
- Both functions are SECURITY DEFINER with search_path locked.
- EXECUTE granted to anon + authenticated (public game, no sign-in), revoked from PUBLIC.
- Grants: functions touch profiles (balance update) and trades (insert), already granted.
*/

CREATE OR REPLACE FUNCTION create_token(
  p_profile_id uuid,
  p_name text,
  p_ticker text,
  p_emoji text
) RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile profiles;
  v_token_id uuid;
BEGIN
  SELECT * INTO v_profile FROM profiles WHERE id = p_profile_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Профиль не найден';
  END IF;
  IF v_profile.balance < 100 THEN
    RAISE EXCEPTION 'Недостаточно Coins';
  END IF;

  UPDATE profiles SET balance = balance - 100 WHERE id = p_profile_id;

  INSERT INTO tokens (creator_id, name, ticker, emoji)
  VALUES (p_profile_id, p_name, upper(p_ticker), p_emoji)
  RETURNING id INTO v_token_id;

  INSERT INTO trades (token_id, trader_name, side, coin_amount, token_amount, price)
  VALUES (v_token_id, 'Создание токена', 'genesis', 10000, 1000000, 0.01);

  RETURN v_token_id;
END;
$$;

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
  v_coin_in numeric;
  v_token_in numeric;
  v_coin_out numeric;
  v_token_out numeric;
  v_new_coin numeric;
  v_new_token numeric;
  v_balance numeric;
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
    INSERT INTO trades (token_id, trader_name, side, coin_amount, token_amount, price)
    VALUES (p_token_id, p_trader_name, 'buy', p_coin_amount, v_token_out, v_new_coin / v_new_token);
    RETURN QUERY SELECT v_new_coin / v_new_token, v_balance, p_coin_amount, v_token_out;
  ELSE
    IF p_token_amount IS NULL OR p_token_amount <= 0 THEN
      RAISE EXCEPTION 'Введите количество токенов';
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

REVOKE EXECUTE ON FUNCTION create_token(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION create_token(uuid, text, text, text) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION execute_trade(uuid, uuid, text, numeric, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION execute_trade(uuid, uuid, text, numeric, numeric, text) TO anon, authenticated;
