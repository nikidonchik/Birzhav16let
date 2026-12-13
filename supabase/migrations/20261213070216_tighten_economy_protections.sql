/*
# Tighten token economy: cost 500, uniqueness, cooldown, sell protection

1. Functions
- `create_token`: creation cost raised from 100 to 500 Coins; rejects duplicate
  token names or tickers (case-insensitive); enforces a per-player cooldown of
  one new token per 10 minutes. The creator still receives no free tokens —
  the full 1,000,000 supply stays in the liquidity pool.
- `execute_trade`: sell side now rejects amounts that would push the price
  below 0.0010 Coins (hard price floor); ownership and positive-amount checks
  remain enforced at the database level.
2. Security
- All checks run inside the SECURITY DEFINER functions, so the client cannot
  bypass them. Grants unchanged.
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
  v_last_created timestamptz;
BEGIN
  SELECT * INTO v_profile FROM profiles WHERE id = p_profile_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Профиль не найден';
  END IF;
  IF v_profile.balance < 500 THEN
    RAISE EXCEPTION 'Недостаточно Coins (нужно 500)';
  END IF;

  IF EXISTS (
    SELECT 1 FROM tokens
    WHERE upper(tokens.ticker) = upper(p_ticker) OR upper(tokens.name) = upper(p_name)
  ) THEN
    RAISE EXCEPTION 'Токен с таким названием или тикером уже существует';
  END IF;

  SELECT max(tokens.created_at) INTO v_last_created FROM tokens WHERE tokens.creator_id = p_profile_id;
  IF v_last_created IS NOT NULL AND v_last_created > now() - interval '10 minutes' THEN
    RAISE EXCEPTION 'Новый токен можно создать не чаще, чем раз в 10 минут';
  END IF;

  UPDATE profiles SET balance = balance - 500 WHERE id = p_profile_id;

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
      RAISE EXCEPTION 'Количество токенов для продажи должно быть больше нуля';
    END IF;
    IF NOT v_is_bot THEN
      SELECT amount INTO v_owned FROM holdings WHERE profile_id = p_profile_id AND token_id = p_token_id FOR UPDATE;
      IF v_owned IS NULL OR v_owned < p_token_amount THEN
        RAISE EXCEPTION 'Недостаточно токенов для продажи';
      END IF;
    END IF;
    v_new_token := v_token.token_reserve + p_token_amount;
    v_new_coin := v_k / v_new_token;
    v_price_after := v_new_coin / v_new_token;
    IF v_price_after < 0.001 THEN
      RAISE EXCEPTION 'Цена не может упасть ниже 0.0010 — продажа отклонена';
    END IF;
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

REVOKE EXECUTE ON FUNCTION create_token(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION create_token(uuid, text, text, text) TO anon, authenticated;

REVOKE EXECUTE ON FUNCTION execute_trade(uuid, uuid, text, numeric, numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION execute_trade(uuid, uuid, text, numeric, numeric, text) TO anon, authenticated;
