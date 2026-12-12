import { useMemo, useState } from 'react';
import { ArrowLeft, Share2 } from 'lucide-react';
import PriceChart from '@/components/PriceChart';
import TradePanel from '@/components/TradePanel';
import RecentTrades from '@/components/RecentTrades';
import { openTelegramLink, tokenShareLink } from '@/lib/telegram';
import { formatCoins, formatPrice, formatTokens, type Holding, type Token, type Trade } from '@/lib/types';

interface Props {
  token: Token;
  trades: Trade[];
  balance: number;
  holdings: Holding[];
  onTrade: (side: 'buy' | 'sell', amount: number) => Promise<string | null>;
  onBack: () => void;
}

export default function TokenPage({ token, trades, balance, holdings, onTrade, onBack }: Props) {
  const [timeframe, setTimeframe] = useState('1m');
  const [shared, setShared] = useState(false);

  const share = async () => {
    const link = tokenShareLink(token.id);
    const text = `Залетай в мой токен ${token.name} (${token.ticker}) на бирже CoinPlay! Текущая цена: ${formatPrice(price)} Coins 🚀 ${link}`;
    try {
      await navigator.clipboard.writeText(text);
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
    openTelegramLink(
      `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(
        `Залетай в мой токен ${token.name} (${token.ticker}) на бирже CoinPlay! Текущая цена: ${formatPrice(price)} Coins 🚀`
      )}`
    );
  };

  const price = useMemo(
    () => Number(token.coin_reserve) / Number(token.token_reserve),
    [token.coin_reserve, token.token_reserve]
  );
  const owned = Number(holdings.find((h) => h.token_id === token.id)?.amount ?? 0);

  const first = Number(trades[0]?.price ?? price);
  const change = first > 0 ? ((price - first) / first) * 100 : 0;

  return (
    <div className="space-y-4">
      <button
        onClick={onBack}
        className="flex items-center gap-2 text-sm text-[#848E9C] hover:text-white transition-colors"
      >
        <ArrowLeft size={18} />
        Назад на рынок
      </button>

      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-[#161A1E] border border-[#2B3139] flex items-center justify-center text-2xl shrink-0">
            {token.emoji}
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-white truncate">{token.name}</h1>
            <p className="text-xs text-[#848E9C] font-medium tracking-wide">{token.ticker} / Coins</p>
          </div>
          <button
            onClick={share}
            className="p-2 rounded-lg bg-[#0B0E11] border border-[#2B3139] text-[#848E9C] hover:text-[#0ECB81] active:scale-90 transition-all shrink-0"
            aria-label="Поделиться токеном"
          >
            <Share2 size={15} />
          </button>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xl sm:text-2xl font-bold text-white tabular-nums">{formatPrice(price)}</div>
          <div className={`text-xs font-semibold tabular-nums ${change >= 0 ? 'text-[#0ECB81]' : 'text-[#F6465D]'}`}>
            {change >= 0 ? '+' : ''}{change.toFixed(2)}%
          </div>
        </div>
      </div>

      {shared && (
        <p className="text-xs text-[#0ECB81] text-center">Ссылка скопирована — отправьте её другу!</p>
      )}

      <div className="bg-[#161A1E] rounded-2xl p-4 border border-[#2B3139]">
        <PriceChart trades={trades} timeframe={timeframe} onTimeframeChange={setTimeframe} />
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="bg-[#161A1E] rounded-xl p-3 border border-[#2B3139]">
          <p className="text-[10px] text-[#848E9C] mb-1">Резерв Coins</p>
          <p className="text-sm font-semibold text-white truncate tabular-nums">{formatCoins(Number(token.coin_reserve))}</p>
        </div>
        <div className="bg-[#161A1E] rounded-xl p-3 border border-[#2B3139]">
          <p className="text-[10px] text-[#848E9C] mb-1">Резерв токенов</p>
          <p className="text-sm font-semibold text-white truncate tabular-nums">{formatTokens(Number(token.token_reserve))}</p>
        </div>
        <div className="bg-[#161A1E] rounded-xl p-3 border border-[#2B3139]">
          <p className="text-[10px] text-[#848E9C] mb-1">Объём торгов</p>
          <p className="text-sm font-semibold text-amber-400 truncate tabular-nums">{formatCoins(Number(token.volume_coins))}</p>
        </div>
      </div>

      <TradePanel
        token={token}
        balance={balance}
        ownedTokens={owned}
        price={price}
        onTrade={onTrade}
      />

      <RecentTrades trades={trades} />
    </div>
  );
}
