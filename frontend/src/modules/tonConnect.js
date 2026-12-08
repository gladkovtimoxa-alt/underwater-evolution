// TonConnect UI integration module (JavaScript version for React)
import { TonConnectUI } from '@tonconnect/ui';

let tonConnect = null;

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

// Export the TonConnectUI instance directly
if (!tonConnect) {
  try {
    tonConnect = initTonConnect();
  } catch (e) {
    console.error('Failed to initialize TonConnect:', e);
  }
}

export default tonConnect;
