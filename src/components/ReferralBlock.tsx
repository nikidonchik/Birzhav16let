import { useState } from 'react';
import { Gift, Copy, Send, Users } from 'lucide-react';
import { openTelegramLink, referralLink } from '@/lib/telegram';

interface Props {
  telegramId: string | null;
  friends: number;
}

export default function ReferralBlock({ telegramId, friends }: Props) {
  const [copied, setCopied] = useState(false);

  if (!telegramId) return null;
  const link = referralLink(telegramId);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable */
    }
  };

  const send = () => {
    openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('Залетай в CoinPlay — получи 1 000 Coins бонусом!')}`);
  };

  return (
    <div className="bg-gradient-to-br from-[#0ECB81]/15 via-[#161A1E] to-[#161A1E] border border-[#0ECB81]/40 rounded-2xl p-4 mb-4">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-[#0ECB81]/20 border border-[#0ECB81]/40 flex items-center justify-center shrink-0">
          <Gift size={20} className="text-[#0ECB81]" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-white text-sm">Пригласить друга (+1 000 Coins)</p>
          <p className="text-xs text-[#848E9C] mt-0.5">
            Вы и друг получите по 1 000 Coins. Бонус за каждого нового игрока.
          </p>
          <p className="text-xs text-[#0ECB81] font-semibold mt-1 flex items-center gap-1">
            <Users size={12} />
            Приглашено друзей: {friends}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <button
          onClick={copy}
          className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#0B0E11] border border-[#2B3139] text-xs font-semibold text-white hover:border-[#0ECB81]/50 active:scale-95 transition-all"
        >
          <Copy size={14} />
          {copied ? 'Скопировано!' : 'Скопировать ссылку'}
        </button>
        <button
          onClick={send}
          className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#0ECB81] text-black text-xs font-bold hover:bg-[#0fc582] active:scale-95 transition-all"
        >
          <Send size={14} />
          Отправить другу
        </button>
      </div>
    </div>
  );
}
