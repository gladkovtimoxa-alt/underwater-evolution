// TonConnect UI integration module
import { TonConnectUI } from '@tonconnect/ui';

let tonConnect: TonConnectUI | null = null;

export const initTonConnect = () => {
  if (!tonConnect) {
    tonConnect = new TonConnectUI({
      manifestUrl: 'https://ton-connect.github.io/demo-dapp-with-react-ui/tonconnect-manifest.json',
      buttonRootId: 'ton-connect-button'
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

export default initTonConnect();
