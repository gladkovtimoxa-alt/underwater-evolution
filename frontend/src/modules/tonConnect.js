// TonConnect UI integration (npm-пакет @tonconnect/ui v3, версия закреплена в package.json).
//
// ВАЖНО: manifestUrl ДОЛЖЕН быть АБСОЛЮТНЫМ (с origin). SDK v4 кладёт его в
// connect-запрос как есть (проверено в исходниках @tonconnect/sdk@4.0.0), и
// облачные кошельки (Wallet в Telegram и т.п.) получают относительный путь
// "/tonconnect-manifest.json" без хоста → не могут загрузить манифест →
// окно согласия закрывается сразу. Отсюда баг "коннект не проходит".
import { TonConnectUI } from '@tonconnect/ui';

let tonConnect = null;
let manifestOverride = null;

/** Установить абсолютный URL манифеста (до создания инстанса). */
export const setManifestUrlOverride = (url) => {
  if (url) manifestOverride = url;
};

/** Манифест, который реально используется (для панели диагностики). */
export const getManifestUrlInUse = () => {
  if (manifestOverride) return manifestOverride;
  const envUrl = import.meta.env.VITE_TONCONNECT_MANIFEST_URL;
  if (envUrl) return envUrl;
  // Абсолютный URL от текущего origin — никогда относительный путь!
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/tonconnect-manifest.json`;
};

export const initTonConnect = () => {
  if (!tonConnect) {
    tonConnect = new TonConnectUI({
      manifestUrl: getManifestUrlInUse(),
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

export default { initTonConnect, getTonConnect, setManifestUrlOverride, getManifestUrlInUse };
