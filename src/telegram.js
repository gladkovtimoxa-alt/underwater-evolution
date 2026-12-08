// Инициализация Telegram WebApp
export function initTelegram() {
  if (window.Telegram && window.Telegram.WebApp) {
    // Ждём готовности WebApp
    window.Telegram.WebApp.ready();
    console.log('Telegram WebApp готов к работе');

    // Расширяем WebApp на весь экран
    if (window.Telegram.WebApp.expand) {
      window.Telegram.WebApp.expand();
    }
  } else {
    console.warn('Telegram WebApp не найдена - приложение запущено в браузере');
  }
}
