declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        openTelegramLink: (url: string) => void;
        openLink: (url: string) => void;
        initDataUnsafe?: {
          user?: {
            id: number;
            first_name?: string;
            last_name?: string;
            username?: string;
          };
          start_param?: string;
        };
      };
    };
  }
}

export interface TgUser {
  telegramId: string;
  username: string;
}

export function getTelegramUser(): TgUser | null {
  const user = window.Telegram?.WebApp?.initDataUnsafe?.user;
  if (!user || !user.id) return null;
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
  return {
    telegramId: String(user.id),
    username: name || user.username || `Игрок ${user.id}`,
  };
}

export function initTelegram(): void {
  const wa = window.Telegram?.WebApp;
  if (wa) {
    wa.ready();
    wa.expand();
  }
}

export function getStartParam(): string | null {
  return window.Telegram?.WebApp?.initDataUnsafe?.start_param ?? null;
}

export function openTelegramLink(url: string): void {
  const wa = window.Telegram?.WebApp;
  if (wa?.openTelegramLink) {
    wa.openTelegramLink(url);
  } else {
    window.open(url, '_blank');
  }
}

export function appBotUsername(): string {
  return (import.meta.env.VITE_TELEGRAM_BOT_USERNAME as string | undefined) || 'coinplay_bot';
}

export function referralLink(telegramId: string): string {
  return `https://t.me/${appBotUsername()}/app?startapp=ref_${telegramId}`;
}

export function tokenShareLink(tokenId: string): string {
  return `https://t.me/${appBotUsername()}/app?startapp=token_${tokenId}`;
}

export function getGuestUser(): TgUser {
  let id = localStorage.getItem('coinplay_device_id');
  if (!id) {
    id = `guest-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
    localStorage.setItem('coinplay_device_id', id);
  }
  return { telegramId: id, username: 'Гость' };
}
