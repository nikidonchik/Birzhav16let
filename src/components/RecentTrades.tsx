import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { formatCoins, shortTime, type Trade } from '@/lib/types';

export default function RecentTrades({ trades }: { trades: Trade[] }) {
  const recent = [...trades]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 10);

  return (
    <div className="bg-[#161A1E] rounded-2xl p-4 border border-[#2B3139]">
      <h3 className="text-sm font-semibold text-white mb-3">Последние сделки</h3>
      {recent.length === 0 ? (
        <p className="text-xs text-[#5E6673]">Сделок пока нет — будьте первым</p>
      ) : (
        <div className="space-y-2.5">
          {recent.map((t) => (
            <div key={t.id} className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 min-w-0">
                {t.side === 'buy' ? (
                  <ArrowUpRight size={14} className="text-[#0ECB81] shrink-0" />
                ) : t.side === 'sell' ? (
                  <ArrowDownRight size={14} className="text-[#F6465D] shrink-0" />
                ) : (
                  <span className="w-[14px] text-center text-[10px] text-amber-400 shrink-0">★</span>
                )}
                <span className="text-[#B7BDC6] truncate max-w-[110px]">{t.trader_name || 'Аноним'}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0 tabular-nums">
                <span className={t.side === 'sell' ? 'text-[#0ECB81] font-medium' : 'text-[#B7BDC6]'}>
                  {t.side === 'sell' ? '+' : '−'}{formatCoins(Number(t.coin_amount))} Coins
                </span>
                <span className="text-[#5E6673]">{shortTime(t.created_at)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
