export interface Profile {
  id: string;
  telegram_id: string;
  username: string | null;
  balance: number;
}

export interface Token {
  id: string;
  creator_id: string | null;
  name: string;
  ticker: string;
  emoji: string;
  coin_reserve: number;
  token_reserve: number;
  volume_coins: number;
  created_at: string;
}

export interface Trade {
  id: string;
  token_id: string;
  trader_name: string | null;
  side: 'buy' | 'sell' | 'genesis';
  coin_amount: number;
  token_amount: number;
  price: number;
  created_at: string;
}

export interface Holding {
  token_id: string;
  amount: number;
  avg_price: number;
}

export interface LeaderRow {
  id: string;
  username: string | null;
  balance: number;
}

export function formatCoins(n: number): string {
  return n.toLocaleString('ru-RU', { maximumFractionDigits: 2 });
}

export function formatPrice(n: number): string {
  if (n >= 1) return n.toFixed(2);
  if (n >= 0.001) return n.toFixed(4);
  return n.toPrecision(3);
}

export function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toFixed(2);
}

export function formatVolume(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toFixed(0);
}

export function shortTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}
