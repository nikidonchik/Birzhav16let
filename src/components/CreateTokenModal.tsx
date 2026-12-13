import { useState } from 'react';
import { X } from 'lucide-react';

const EMOJIS = ['🪙', '💎', '🚀', '🔥', '⚡', '🌙', '⭐', '🐱', '🎮', '🍕', '👑', '🤖', '🐺', '🍀', '🎯', '🦄'];

interface Props {
  open: boolean;
  balance: number;
  onClose: () => void;
  onCreate: (name: string, ticker: string, emoji: string) => Promise<string | null>;
}

const COST = 500;

export default function CreateTokenModal({ open, balance, onClose, onCreate }: Props) {
  const [name, setName] = useState('');
  const [ticker, setTicker] = useState('');
  const [emoji, setEmoji] = useState('🪙');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const tickerValid = /^[A-Za-zА-Яа-яЁё]{3,5}$/.test(ticker.trim());
  const nameValid = name.trim().length >= 2;

  const submit = async () => {
    if (!nameValid || !tickerValid || busy) return;
    setBusy(true);
    setError(null);
    const err = await onCreate(name.trim(), ticker.trim().toUpperCase(), emoji);
    if (err) {
      setError(err);
      setBusy(false);
    } else {
      setName('');
      setTicker('');
      setEmoji('🪙');
      setBusy(false);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-md bg-[#161A1E] border border-[#2B3139] rounded-t-3xl sm:rounded-3xl p-5 pb-8 sm:pb-5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">Создать токен</h2>
          <button onClick={onClose} className="p-2 rounded-lg bg-[#0B0E11] text-[#848E9C] hover:text-white transition-colors">
            <X size={18} />
          </button>
        </div>

        <label className="block text-xs text-[#848E9C] mb-1.5">Название</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={30}
          placeholder="Например, Звёздная монета"
          className="w-full bg-[#0B0E11] border border-[#2B3139] rounded-xl px-4 py-3 text-white placeholder-[#5E6673] outline-none focus:border-[#0ECB81]/60 transition-colors mb-4"
        />

        <label className="block text-xs text-[#848E9C] mb-1.5">Тикер (3–5 букв)</label>
        <input
          value={ticker}
          onChange={(e) => setTicker(e.target.value.toUpperCase())}
          maxLength={5}
          placeholder="Например, ZVEZ"
          className="w-full bg-[#0B0E11] border border-[#2B3139] rounded-xl px-4 py-3 text-white placeholder-[#5E6673] outline-none focus:border-[#0ECB81]/60 uppercase tracking-wider"
        />
        {ticker.length > 0 && !tickerValid && (
          <p className="text-xs text-amber-400 mt-1.5">Тикер должен быть от 3 до 5 букв</p>
        )}

        <label className="block text-xs text-[#848E9C] mt-4 mb-2">Иконка</label>
        <div className="grid grid-cols-8 gap-2">
          {EMOJIS.map((e, i) => (
            <button
              key={`${e}-${i}`}
              onClick={() => setEmoji(e)}
              className={`aspect-square rounded-xl text-xl flex items-center justify-center transition-all active:scale-90 ${
                emoji === e
                  ? 'bg-[#0ECB81]/20 border-2 border-[#0ECB81]'
                  : 'bg-[#0B0E11] border-2 border-[#2B3139] hover:border-[#848E9C]'
              }`}
            >
              {e}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between bg-[#0B0E11] rounded-xl px-4 py-3 mt-4 border border-[#2B3139]">
          <span className="text-xs text-[#848E9C]">Стоимость создания</span>
          <span className="text-sm font-bold text-amber-400">{COST} Coins</span>
        </div>

        {balance < COST && <p className="text-xs text-[#F6465D] mt-3">Недостаточно Coins (нужно {COST})</p>}
        {error && <p className="text-xs text-[#F6465D] mt-3 bg-[#F6465D]/10 rounded-lg px-3 py-2">{error}</p>}

        <button
          onClick={submit}
          disabled={!nameValid || !tickerValid || busy || balance < COST}
          className="w-full mt-4 py-3.5 rounded-xl bg-[#0ECB81] hover:bg-[#0fc582] text-black font-bold transition-all active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {busy ? 'Создаём…' : `Создать за ${COST} Coins`}
        </button>
      </div>
    </div>
  );
}
