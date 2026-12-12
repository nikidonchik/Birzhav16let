import { useMemo, useState } from 'react';
import { ChevronRight, Share2 } from 'lucide-react';
import ReferralBlock from '@/components/ReferralBlock';
import ProfitCardModal from '@/components/ProfitCardModal';
import { formatCoins, formatPrice, formatTokens, type Holding, type Token } from '@/lib/types';

interface Props {
  tokens: Token[];
  holdings: Holding[];
  balance: number;
  username: string | null;
  telegramId: string | null;
  friends: number;
  onSelect: (id: string) => void;
}

export default function PortfolioScreen({ tokens, holdings, balance, username, telegramId, friends, onSelect }: Props) {
  const [card, setCard] = useState<{ token: Token; pnl: number; value: number } | null>(null);
  const rows = holdings
    .map((h) => {
      const token = tokens.find((t) => t.id === h.token_id);
      if (!token) return null;
      const price = Number(token.coin_reserve) / Number(token.token_reserve);
      const value = Number(h.amount) * price;
      const invested = Number(h.amount) * Number(h.avg_price);
      const pnl = invested > 0 ? ((value - invested) / invested) * 100 : 0;
      return { h, token, price, value, pnl };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  const portfolioValue = rows.reduce((s, r) => s + r.value, 0);

  return (
    <div>
      <h1 className="text-xl font-bold text-white mb-4">Портфель</h1>

      <ReferralBlock telegramId={telegramId} friends={friends} />

      <div className="bg-gradient-to-br from-[#1B232C] to-[#161A1E] border border-[#2B3139] rounded-2xl p-5 mb-4">
        <p className="text-xs text-[#848E9C] mb-1">Общий баланс</p>
        <p className="text-3xl font-bold text-white tabular-nums">
          {formatCoins(balance)} <span className="text-base text-amber-400">Coins</span>
        </p>
        <p className="text-xs text-[#848E9C] mt-2">
          Токены в портфеле: ≈ {formatCoins(portfolioValue)} Coins · {username || 'Трейдер'}
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#161A1E] border border-[#2B3139] flex items-center justify-center text-3xl mb-4">
            📊
          </div>
          <p className="text-[#848E9C] text-sm">Вы пока не покупали токены</p>
          <p className="text-[#5E6673] text-xs mt-1">Купите токены на вкладке «Рынок»</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map(({ h, token, price, value, pnl }) => {
            const up = pnl >= 0;
            return (
              <button
                key={h.token_id}
                onClick={() => onSelect(token.id)}
                className="w-full bg-[#161A1E] rounded-2xl p-4 border border-[#2B3139] hover:border-[#0ECB81]/40 transition-colors text-left flex items-center gap-3.5"
              >
                <div className="w-11 h-11 rounded-xl bg-[#0B0E11] border border-[#2B3139] flex items-center justify-center text-xl shrink-0">
                  {token.emoji}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white text-sm truncate">{token.name}</p>
                  <p className="text-xs text-[#848E9C] mt-0.5 tabular-nums">
                    {formatTokens(Number(h.amount))} {token.ticker} · {formatPrice(price)}
                  </p>
                </div>
                <div className="text-right shrink-0 flex items-center gap-1">
                  <div>
                    <p className="font-semibold text-white text-sm tabular-nums">{formatCoins(value)}</p>
                    <p className={`text-xs font-semibold tabular-nums mt-0.5 ${up ? 'text-[#0ECB81]' : 'text-[#F6465D]'}`}>
                      {up ? '+' : ''}{pnl.toFixed(2)}%
                    </p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setCard({ token, pnl, value });
                    }}
                    className="p-1.5 rounded-lg text-[#848E9C] hover:text-[#0ECB81] active:scale-90 transition-all"
                    aria-label="Поделиться результатом"
                  >
                    <Share2 size={14} />
                  </button>
                  <ChevronRight size={16} className="text-[#5E6673]" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      <ProfitCardModal
        open={card !== null}
        token={card?.token!}
        pnl={card?.pnl ?? 0}
        valueCoins={card?.value ?? 0}
        onClose={() => setCard(null)}
      />
    </div>
  );
}
