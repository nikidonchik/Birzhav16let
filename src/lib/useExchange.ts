import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { getGuestUser, getStartParam, getTelegramUser, initTelegram } from '@/lib/telegram';
import type { Holding, LeaderRow, Profile, Token, Trade } from '@/lib/types';

const START_BALANCE = 5000;
const TOKEN_COST = 500;
export const MIN_POOL_COINS = 10000;
export const MIN_POOL_TOKENS = 1000000;

export function useExchange() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [tokens, setTokens] = useState<Token[]>([]);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [leaders, setLeaders] = useState<LeaderRow[]>([]);
  const [friends, setFriends] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [booting, setBooting] = useState(true);

  const profileRef = useRef<Profile | null>(null);
  profileRef.current = profile;

  useEffect(() => initTelegram(), []);

  const upsertProfile = useCallback((p: Profile | null) => {
    setProfile(p);
    profileRef.current = p;
  }, []);

  // Bootstrap profile: load by telegram_id / device id, create with 5000 only once.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const tg = getTelegramUser();
      const user = tg ?? getGuestUser();
      const { data: existing } = await supabase
        .from('profiles')
        .select('*')
        .eq('telegram_id', user.telegramId)
        .maybeSingle();
      if (cancelled) return;
      if (existing) {
        upsertProfile(existing);
      } else {
        const { data: created } = await supabase
          .from('profiles')
          .insert({ telegram_id: user.telegramId, username: user.username, balance: START_BALANCE })
          .select()
          .single();
        // Referral bonus: only for a brand-new profile, once.
        const refCode = getStartParam();
        if (created && refCode?.startsWith('ref_')) {
          await supabase.rpc('claim_referral', {
            p_new_profile_id: created.id,
            p_referrer_code: refCode.slice(4),
          });
          const { data: refreshed } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', created.id)
            .maybeSingle();
          if (!cancelled) upsertProfile(refreshed ?? created);
          return;
        }
        if (!cancelled) upsertProfile(created ?? null);
      }
      if (!cancelled) setBooting(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [upsertProfile]);

  const loadTokens = useCallback(async () => {
    const { data } = await supabase.from('tokens').select('*').order('created_at', { ascending: false });
    if (data) setTokens(data);
  }, []);

  const loadHoldings = useCallback(async (profileId: string) => {
    const { data } = await supabase
      .from('holdings')
      .select('token_id, amount, avg_price')
      .eq('profile_id', profileId)
      .gt('amount', 0);
    if (data) setHoldings(data);
  }, []);

  const loadLeaders = useCallback(async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, username, balance')
      .order('balance', { ascending: false })
      .limit(50);
    if (data) setLeaders(data);
  }, []);

  const loadFriends = useCallback(async (profileId: string) => {
    const { count } = await supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('referred_by', profileId);
    setFriends(count ?? 0);
  }, []);

  useEffect(() => {
    loadTokens();
  }, [loadTokens]);

  useEffect(() => {
    if (!profile) return;
    loadHoldings(profile.id);
    loadLeaders();
    loadFriends(profile.id);
  }, [profile, loadHoldings, loadLeaders, loadFriends]);

  // Realtime: market-wide token changes (reserves, price, volume).
  useEffect(() => {
    const channel = supabase
      .channel('market')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tokens' }, () => loadTokens())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadTokens]);

  // Realtime: own balance + holdings, updated by any trade from any device.
  useEffect(() => {
    if (!profile) return;
    const channel = supabase
      .channel(`me-${profile.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${profile.id}` },
        (payload) => {
          const fresh = payload.new as Profile;
          upsertProfile({ ...profileRef.current, ...fresh });
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'holdings', filter: `profile_id=eq.${profile.id}` },
        () => loadHoldings(profile.id)
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile, loadHoldings, upsertProfile]);

  // Realtime: trades for the open token, full history on open + live inserts.
  useEffect(() => {
    if (!selectedId) {
      setTrades([]);
      return;
    }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from('trades')
        .select('*')
        .eq('token_id', selectedId)
        .order('created_at', { ascending: true })
        .limit(2000);
      if (!cancelled) setTrades(data ?? []);
    })();
    const channel = supabase
      .channel(`trades-${selectedId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'trades', filter: `token_id=eq.${selectedId}` },
        (payload) => {
          setTrades((prev) => [...prev, payload.new as Trade]);
        }
      )
      .subscribe();
    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [selectedId]);

  const createToken = useCallback(
    async (name: string, ticker: string, emoji: string): Promise<string | null> => {
      const p = profileRef.current;
      if (!p) return 'Профиль ещё загружается';
      const { data, error } = await supabase.rpc('create_token', {
        p_profile_id: p.id,
        p_name: name,
        p_ticker: ticker,
        p_emoji: emoji,
      });
      if (error) return error.message;
      // cost is deducted server-side; refresh the profile balance
      const { data: fresh } = await supabase.from('profiles').select('*').eq('id', p.id).maybeSingle();
      if (fresh) upsertProfile(fresh);
      await loadTokens();
      await loadHoldings(p.id);
      setSelectedId(data as string);
      return null;
    },
    [loadTokens, loadHoldings, upsertProfile]
  );

  const doTrade = useCallback(
    async (side: 'buy' | 'sell', amount: number): Promise<string | null> => {
      const p = profileRef.current;
      if (!p || !selectedId) return 'Ошибка: профиль или токен не найдены';
      const { data, error } = await supabase.rpc('execute_trade', {
        p_token_id: selectedId,
        p_profile_id: p.id,
        p_side: side,
        p_coin_amount: side === 'buy' ? amount : null,
        p_token_amount: side === 'sell' ? amount : null,
        p_trader_name: p.username,
      });
      if (error) return error.message;
      const row = Array.isArray(data) ? data[0] : data;
      if (row && row.new_balance !== null && row.new_balance !== undefined) {
        upsertProfile({ ...p, balance: Number(row.new_balance) });
      }
      await loadHoldings(p.id);
      return null;
    },
    [selectedId, loadHoldings, upsertProfile]
  );

  return {
    profile,
    booting,
    tokens,
    holdings,
    leaders,
    friends,
    selectedId,
    setSelectedId,
    trades,
    createToken,
    doTrade,
  };
}
