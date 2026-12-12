/*
# Add referral system

1. Modified Tables
- `profiles`: new column `referred_by` (uuid, references profiles) — set once when a
  player joins through a referral link, prevents double bonuses for the same friend.
- Index on `referred_by` for counting invited friends.
2. New Functions
- `claim_referral(p_new_profile_id uuid, p_referrer_code text)` — SECURITY DEFINER.
  Called right after a brand-new profile is created via a referral link. Grants
  +1 000 Coins to the new player and +1 000 Coins to the inviter, and records
  `referred_by` exactly once (no-op if already set, referrer missing, or self-referral).
3. Security
- RLS unchanged: `referred_by` is set only by the definer function, not by clients.
- EXECUTE granted to anon + authenticated, revoked from PUBLIC (public game, no sign-in).
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS referred_by uuid REFERENCES profiles(id);
CREATE INDEX IF NOT EXISTS idx_profiles_referred_by ON profiles (referred_by);

CREATE OR REPLACE FUNCTION claim_referral(
  p_new_profile_id uuid,
  p_referrer_code text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referrer profiles;
  v_new profiles;
BEGIN
  SELECT * INTO v_new FROM profiles WHERE id = p_new_profile_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF v_new.referred_by IS NOT NULL THEN
    RETURN;
  END IF;
  SELECT * INTO v_referrer FROM profiles WHERE telegram_id = p_referrer_code FOR UPDATE;
  IF NOT FOUND THEN
    RETURN;
  END IF;
  IF v_referrer.id = v_new.id THEN
    RETURN;
  END IF;
  UPDATE profiles SET referred_by = v_referrer.id WHERE id = v_new.id;
  UPDATE profiles SET balance = balance + 1000 WHERE id = v_referrer.id;
  UPDATE profiles SET balance = balance + 1000 WHERE id = v_new.id;
END;
$$;

REVOKE EXECUTE ON FUNCTION claim_referral(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION claim_referral(uuid, text) TO anon, authenticated;
