import { useState } from 'react';
import { BarChart3, Briefcase, Trophy, Plus } from 'lucide-react';
import { useExchange } from '@/lib/useExchange';
import { formatCoins } from '@/lib/types';
import { getTelegramUser } from '@/lib/telegram';
import MarketScreen from '@/components/MarketScreen';
import PortfolioScreen from '@/components/PortfolioScreen';
import LeadersScreen from '@/components/LeadersScreen';
import TokenPage from '@/components/TokenPage';
import CreateTokenModal from '@/components/CreateTokenModal';

type Tab = 'market' | 'portfolio' | 'leaders';

const TABS: { key: Tab; label: string; icon: typeof BarChart3 }[] = [
  { key: 'market', label: 'Рынок', icon: BarChart3 },
  { key: 'portfolio', label: 'Портфель', icon: Briefcase },
  { key: 'leaders', label: 'Топ игроков', icon: Trophy },
];

export default function App() {
  const {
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
  } = useExchange();

  const [tab, setTab] = useState<Tab>('market');
  const [modalOpen, setModalOpen] = useState(false);

  const selected = tokens.find((t) => t.id === selectedId) ?? null;

  const openToken = (id: string) => {
    setSelectedId(id);
    window.scrollTo({ top: 0 });
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-[#0B0E11] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-[#0ECB81] border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0E11] text-white">
      <header className="sticky top-0 z-40 bg-[#0B0E11]/92 backdrop-blur border-b border-[#2B3139]/60">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#0ECB81] flex items-center justify-center text-black text-sm font-black">
              C
            </div>
            <span className="font-bold tracking-tight">CoinPlay</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-[10px] text-[#848E9C] leading-tight">{profile?.username || 'Трейдер'}</p>
              <p className="text-sm font-bold text-amber-400 leading-tight tabular-nums">
                {profile ? `${formatCoins(Number(profile.balance))} Coins` : '…'}
              </p>
            </div>
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-sm font-bold text-black">
              {(profile?.username || '?').slice(0, 1).toUpperCase()}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-4 pb-28">
        {selected ? (
          <TokenPage
            token={selected}
            trades={trades}
            balance={Number(profile?.balance ?? 0)}
            holdings={holdings}
            onTrade={doTrade}
            onBack={() => setSelectedId(null)}
          />
        ) : tab === 'market' ? (
          <MarketScreen tokens={tokens} onSelect={openToken} onCreate={() => setModalOpen(true)} />
        ) : tab === 'portfolio' ? (
          <PortfolioScreen
            tokens={tokens}
            holdings={holdings}
            balance={Number(profile?.balance ?? 0)}
            username={profile?.username ?? null}
            telegramId={getTelegramUser()?.telegramId ?? null}
            friends={friends}
            onSelect={openToken}
          />
        ) : (
          <LeadersScreen leaders={leaders} myId={profile?.id ?? null} />
        )}

        {!selected && (
          <p className="text-center text-[11px] text-[#5E6673] mt-8">
            Симулятор биржи • Виртуальные монеты (без реальных денег)
          </p>
        )}
      </main>

      {!selected && (
        <nav className="fixed bottom-0 inset-x-0 z-40 bg-[#161A1E]/95 backdrop-blur border-t border-[#2B3139]/80 pb-[env(safe-area-inset-bottom)]">
          <div className="max-w-3xl mx-auto grid grid-cols-3">
            {TABS.map(({ key, label, icon: Icon }) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  onClick={() => setTab(key)}
                  className={`flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold transition-colors ${
                    active ? 'text-[#0ECB81]' : 'text-[#5E6673] hover:text-[#848E9C]'
                  }`}
                >
                  <Icon size={20} strokeWidth={active ? 2.4 : 2} />
                  {label}
                </button>
              );
            })}
          </div>
        </nav>
      )}

      {!selected && tab === 'market' && (
        <button
          onClick={() => setModalOpen(true)}
          className="fixed right-4 bottom-20 z-40 w-14 h-14 rounded-2xl bg-[#0ECB81] hover:bg-[#0fc582] text-black flex items-center justify-center shadow-xl shadow-black/50 transition-all active:scale-90"
          aria-label="Создать токен"
        >
          <Plus size={26} strokeWidth={2.5} />
        </button>
      )}

      <CreateTokenModal
        open={modalOpen}
        balance={Number(profile?.balance ?? 0)}
        onClose={() => setModalOpen(false)}
        onCreate={createToken}
      />
    </div>
  );
}
