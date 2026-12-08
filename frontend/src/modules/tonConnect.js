// TonConnect UI integration (npm-пакет @tonconnect/ui, версия закреплена в package.json).
// Манифест — собственный, из public/tonconnect-manifest.json (раздаётся тем же доменом).
import { TonConnectUI } from '@tonconnect/ui';

let tonConnect = null;

export const initTonConnect = () => {
  if (!tonConnect) {
    tonConnect = new TonConnectUI({
      manifestUrl: import.meta.env.VITE_TONCONNECT_MANIFEST_URL || '/tonconnect-manifest.json',
      buttonRootId: null, // своя кнопка в App.jsx, SDK-кнопку не рендерим
    });
  }
  return tonConnect;
};

export const getTonConnect = () => {
  if (!tonConnect) {
    throw new Error('TonConnect not initialized. Call initTonConnect first.');
  }
  return tonConnect;
};

export default { initTonConnect, getTonConnect };
