import { useState } from 'react';
import { Copy, Share2, X } from 'lucide-react';
import { formatCoins, formatPrice, type Token } from '@/lib/types';

interface Props {
  open: boolean;
  token: Token;
  pnl: number;
  valueCoins: number;
  onClose: () => void;
}

export default function ProfitCardModal({ open, token, pnl, valueCoins, onClose }: Props) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;
  const price = Number(token.coin_reserve) / Number(token.token_reserve);
  const up = pnl >= 0;

  const share = async () => {
    const text = up
      ? `Я заработал ${up ? '+' : ''}${pnl.toFixed(1)}% на ${token.ticker} в CoinPlay! 🚀`
      : `Мой результат на ${token.ticker} в CoinPlay: ${pnl.toFixed(1)}%`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-sm bg-[#161A1E] border border-[#2B3139] rounded-3xl p-5">
        <div className="flex justify-end">
          <button onClick={onClose} className="p-2 rounded-lg bg-[#0B0E11] text-[#848E9C] hover:text-white">
            <X size={16} />
          </button>
        </div>

        <div className="bg-gradient-to-b from-[#0B0E11] to-[#161A1E] border border-[#2B3139] rounded-2xl p-6 text-center">
          <div className="flex items-center justify-center gap-1.5 mb-6">
            <div className="w-5 h-5 rounded bg-[#0ECB81] flex items-center justify-center text-black text-[10px] font-black">
              C
            </div>
            <span className="text-xs font-bold tracking-wide text-[#848E9C]">CoinPlay</span>
          </div>
          <div className="flex items-center justify-center gap-2 mb-2">
            <span className="text-3xl">{token.emoji}</span>
            <span className="font-bold text-white text-lg">{token.ticker}</span>
          </div>
          <p className={`text-5xl font-black tabular-nums ${up ? 'text-[#0ECB81]' : 'text-[#F6465D]'}`}>
            {up ? '+' : ''}{pnl.toFixed(1)}%
          </p>
          <p className="text-xs text-[#848E9C] mt-3 tabular-nums">
            Цена: {formatPrice(price)} Coins · Вложения: {formatCoins(valueCoins)} Coins
          </p>
        </div>

        <button
          onClick={share}
          className="w-full mt-4 py-3 rounded-xl bg-[#0ECB81] hover:bg-[#0fc582] text-black font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
        >
          <Share2 size={16} />
          {copied ? 'Скопировано!' : 'Скопировать / Поделиться'}
        </button>
        <p className="text-[10px] text-[#5E6673] text-center mt-3">
          Сделайте скриншот и выложите в сторис или чат
        </p>
      </div>
    </div>
  );
}
