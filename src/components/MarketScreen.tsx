import { useMemo, useState } from 'react';
import { Plus, Search, TrendingUp, TrendingDown, BarChart3 } from 'lucide-react';
import { formatPrice, formatVolume, type Token } from '@/lib/types';

type SortKey = 'change' | 'volume' | 'new';

interface Props {
  tokens: Token[];
  onSelect: (id: string) => void;
  onCreate: () => void;
}

function priceOf(t: Token): number {
  return Number(t.coin_reserve) / Number(t.token_reserve);
}

function genesisPrice(): number {
  return 0.01;
}

export default function MarketScreen({ tokens, onSelect, onCreate }: Props) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('new');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = tokens.filter(
      (t) => !q || t.name.toLowerCase().includes(q) || t.ticker.toLowerCase().includes(q)
    );
    const change = (t: Token) => ((priceOf(t) - genesisPrice()) / genesisPrice()) * 100;
    if (sort === 'change') {
      return [...filtered].sort((a, b) => change(b) - change(a));
    }
    if (sort === 'volume') {
      return [...filtered].sort((a, b) => Number(b.volume_coins) - Number(a.volume_coins));
    }
    return [...filtered].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [tokens, query, sort]);

  const sorts: { key: SortKey; label: string }[] = [
    { key: 'new', label: 'Новые' },
    { key: 'change', label: 'По росту' },
    { key: 'volume', label: 'По объёму' },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold text-white">Рынок</h1>
        <button
          onClick={onCreate}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0ECB81] hover:bg-[#0fc582] text-black text-sm font-bold transition-colors active:scale-95"
        >
          <Plus size={16} strokeWidth={2.5} />
          Создать токен
        </button>
      </div>

      <div className="relative mb-3">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#848E9C]" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Поиск по названию или тикеру"
          className="w-full bg-[#161A1E] border border-[#2B3139] rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-[#5E6673] outline-none focus:border-[#0ECB81]/60 transition-colors"
        />
      </div>

      <div className="flex gap-2 mb-3 overflow-x-auto">
        {sorts.map((s) => (
          <button
            key={s.key}
            onClick={() => setSort(s.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
              sort === s.key
                ? 'bg-[#0ECB81]/15 text-[#0ECB81] border border-[#0ECB81]/40'
                : 'bg-[#161A1E] text-[#848E9C] border border-transparent hover:text-white'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#161A1E] border border-[#2B3139] flex items-center justify-center text-3xl mb-4">
            🪙
          </div>
          <p className="text-[#848E9C] mb-6 text-sm">Пока нет созданных токенов</p>
          <button
            onClick={onCreate}
            className="px-6 py-3.5 rounded-2xl bg-[#0ECB81] hover:bg-[#0fc582] text-black font-bold transition-colors active:scale-95"
          >
            + Создать токен
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((t) => {
            const price = priceOf(t);
            const change = ((price - genesisPrice()) / genesisPrice()) * 100;
            const up = change >= 0;
            return (
              <button
                key={t.id}
                onClick={() => onSelect(t.id)}
                className="w-full bg-[#161A1E] rounded-2xl p-4 border border-[#2B3139] hover:border-[#0ECB81]/40 transition-colors text-left flex items-center gap-3.5"
              >
                <div className="w-11 h-11 rounded-xl bg-[#0B0E11] border border-[#2B3139] flex items-center justify-center text-xl shrink-0">
                  {t.emoji}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white text-sm truncate">{t.name}</p>
                  <p className="text-xs text-[#848E9C] flex items-center gap-1 mt-0.5">
                    <BarChart3 size={11} />
                    {formatVolume(Number(t.volume_coins))} Coins · {t.ticker}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-semibold text-white text-sm tabular-nums">{formatPrice(price)}</p>
                  <p
                    className={`text-xs font-semibold flex items-center justify-end gap-0.5 mt-0.5 tabular-nums ${
                      up ? 'text-[#0ECB81]' : 'text-[#F6465D]'
                    }`}
                  >
                    {up ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
                    {up ? '+' : ''}{change.toFixed(1)}%
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
