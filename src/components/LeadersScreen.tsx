import { Trophy, Crown, Medal } from 'lucide-react';
import { formatCoins, type LeaderRow } from '@/lib/types';

interface Props {
  leaders: LeaderRow[];
  myId: string | null;
}

const RANK_STYLES = [
  { icon: Crown, color: 'text-amber-400', bg: 'bg-amber-400/10 border-amber-400/30' },
  { icon: Trophy, color: 'text-slate-300', bg: 'bg-slate-300/10 border-slate-300/30' },
  { icon: Medal, color: 'text-orange-400', bg: 'bg-orange-400/10 border-orange-400/30' },
];

export default function LeadersScreen({ leaders, myId }: Props) {
  return (
    <div>
      <h1 className="text-xl font-bold text-white mb-4">Топ игроков</h1>

      {leaders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#161A1E] border border-[#2B3139] flex items-center justify-center text-3xl mb-4">
            🏆
          </div>
          <p className="text-[#848E9C] text-sm">Рейтинг пока пуст</p>
        </div>
      ) : (
        <div className="space-y-2">
          {leaders.map((p, i) => {
            const rank = RANK_STYLES[i];
            const isMe = p.id === myId;
            return (
              <div
                key={p.id}
                className={`flex items-center gap-3.5 rounded-2xl p-4 border transition-colors ${
                  isMe
                    ? 'bg-[#0ECB81]/5 border-[#0ECB81]/40'
                    : 'bg-[#161A1E] border-[#2B3139]'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                    rank ? `${rank.bg} ${rank.color}` : 'bg-[#0B0E11] border-[#2B3139] text-[#848E9C]'
                  }`}
                >
                  {rank ? (
                    <rank.icon size={16} />
                  ) : (
                    <span className="text-xs font-bold">{i + 1}</span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white text-sm truncate">
                    {p.username || 'Трейдер'}
                    {isMe && <span className="text-[#0ECB81] text-xs font-medium ml-1.5">— это вы</span>}
                  </p>
                  <p className="text-[10px] text-[#5E6673] mt-0.5">Место #{i + 1} в рейтинге</p>
                </div>
                <p className="font-bold text-amber-400 text-sm tabular-nums shrink-0">
                  {formatCoins(Number(p.balance))}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
