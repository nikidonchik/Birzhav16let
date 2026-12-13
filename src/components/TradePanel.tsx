import { useState } from 'react';
import { formatCoins, formatTokens, type Token } from '@/lib/types';

const MIN_POOL_COINS = 10000;
const MIN_POOL_TOKENS = 1000000;

interface Props {
  token: Token;
  balance: number;
  ownedTokens: number;
  price: number;
  onTrade: (side: 'buy' | 'sell', amount: number) => Promise<string | null>;
}

export default function TradePanel({ token, balance, ownedTokens, price, onTrade }: Props) {
  const [tab, setTab] = useState<'buy' | 'sell'>('buy');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const num = parseFloat(amount.replace(',', '.'));
  const valid = !isNaN(num) && num > 0;

  // Keep the pool at or above its starting size: coins only flow in on buy,
  // and on sell the coin side can drop toward the floor — cap by what leaves
  // at least MIN_POOL_COINS in the pool.
  const maxSellTokens = (() => {
    const k = Number(token.coin_reserve) * Number(token.token_reserve);
    const minTokenReserve = k / (Number(token.coin_reserve) - (Number(token.coin_reserve) - MIN_POOL_COINS));
    const byPool = Number(token.token_reserve) <= MIN_POOL_TOKENS ? Infinity : minTokenReserve;
    return Math.min(ownedTokens, Math.max(0, byPool));
  })();

  const validSell = tab === 'sell' ? valid && num <= maxSellTokens : valid;
  const canSellMore = maxSellTokens > 0;

  const estimate = tab === 'buy' ? (valid ? num / price : 0) : valid ? num * price : 0;

  const quick = (pct: number) => {
    if (tab === 'buy') {
      setAmount(((balance * pct) / 100).toFixed(2));
    } else {
      setAmount((Math.min(ownedTokens, maxSellTokens) * (pct / 100)).toString());
    }
  };

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    const err = await onTrade(tab, num);
    if (err) setError(err);
    else setAmount('');
    setBusy(false);
  };

  const buy = tab === 'buy';

  return (
    <div className="bg-[#161A1E] rounded-2xl p-4 border border-[#2B3139]">
      <div className="grid grid-cols-2 gap-2 p-1 bg-[#0B0E11] rounded-xl mb-4">
        <button
          onClick={() => { setTab('buy'); setAmount(''); setError(null); }}
          className={`py-2.5 rounded-lg text-sm font-bold transition-colors ${
            buy ? 'bg-[#0ECB81] text-black' : 'text-[#848E9C] hover:text-white'
          }`}
        >
          Купить
        </button>
        <button
          onClick={() => { setTab('sell'); setAmount(''); setError(null); }}
          className={`py-2.5 rounded-lg text-sm font-bold transition-colors ${
            !buy ? 'bg-[#F6465D] text-white' : 'text-[#848E9C] hover:text-white'
          }`}
        >
          Продать
        </button>
      </div>

      <div className="flex justify-between text-xs mb-2 px-1">
        <span className="text-[#848E9C]">{buy ? 'Ваш баланс' : 'Доступно к продаже'}</span>
        <span className="text-white font-semibold tabular-nums">
          {buy ? `${formatCoins(balance)} Coins` : `${formatTokens(Math.min(ownedTokens, maxSellTokens))} ${token.ticker}`}
        </span>
      </div>

      <div className="relative">
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
          inputMode="decimal"
          placeholder={buy ? 'Сумма в Coins' : `Количество ${token.ticker}`}
          className="w-full bg-[#0B0E11] border border-[#2B3139] rounded-xl px-4 py-3.5 text-base text-white placeholder-[#5E6673] outline-none focus:border-[#0ECB81]/60 transition-colors"
        />
        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-[#5E6673] font-medium pointer-events-none">
          {buy ? 'Coins' : token.ticker}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 mt-3">
        {[25, 50, 100].map((pct) => (
          <button
            key={pct}
            onClick={() => quick(pct)}
            className="py-2 rounded-lg bg-[#0B0E11] border border-[#2B3139] text-xs font-semibold text-[#B7BDC6] hover:border-[#0ECB81]/40 hover:text-white active:scale-95 transition-all"
          >
            {pct}%
          </button>
        ))}
      </div>

      {valid && (
        <div className="flex justify-between text-xs mt-3 px-1">
          <span className="text-[#848E9C]">Вы получите</span>
          <span className={`font-semibold tabular-nums ${buy ? 'text-[#0ECB81]' : 'text-amber-400'}`}>
            ≈ {buy ? `${formatTokens(estimate)} ${token.ticker}` : `${formatCoins(estimate)} Coins`}
          </span>
        </div>
      )}

      {tab === 'sell' && !canSellMore && (
        <p className="mt-3 text-xs text-amber-400 bg-amber-400/10 border border-amber-400/25 rounded-lg px-3 py-2">
          Продажа недоступна: у токена достигнут минимальный резерв пула
        </p>
      )}

      {error && (
        <div className="mt-3 text-xs text-[#F6465D] bg-[#F6465D]/10 border border-[#F6465D]/25 rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      <button
        onClick={submit}
        disabled={!validSell || busy || (tab === 'sell' && !canSellMore)}
        className={`w-full mt-4 py-3.5 rounded-xl font-bold transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed ${
          buy
            ? 'bg-[#0ECB81] hover:bg-[#0fc582] text-black'
            : 'bg-[#F6465D] hover:bg-[#e53e50] text-white'
        }`}
      >
        {busy ? 'Отправляем…' : buy ? `Купить ${token.ticker}` : `Продать ${token.ticker}`}
      </button>
    </div>
  );
}
