let Telegram;

export const initTelegramWebApp = async () => {
  try {
    if (!Telegram) {
      Telegram = window.Telegram?.WebApp;
    }
    if (Telegram && !Telegram.initDataUnsafe) {
      Telegram.ready();
      Telegram.expand();
    }
    console.log('Telegram WebApp initialized:', Telegram ? 'available' : 'not found');

    // Log user data if available
    const user = getTelegramUser();
    if (user) {
      console.log('Telegram user:', user);
    } else {
      console.log('No Telegram user data available');
    }

    return Telegram;
  } catch (error) {
    console.error('Error initializing Telegram WebApp:', error);
    return null;
  }
};

export const getTelegramUser = () => {
  if (!Telegram && window.Telegram?.WebApp) {
    Telegram = window.Telegram.WebApp;
  }
  if (Telegram?.initDataUnsafe?.user) {
    return Telegram.initDataUnsafe.user;
  }
  return null;
};

export default { initTelegramWebApp, getTelegramUser };
