// TonConnect UI integration module - uses CDN script tag for TonConnectUI
// The global TonConnectUI is loaded from index.html

let tonConnectInstance = null;

export const initTonConnect = () => {
  if (!tonConnectInstance && typeof TonConnectUI !== 'undefined') {
    tonConnectInstance = new TonConnectUI({
      manifestUrl: '/tonconnect-manifest.yml',
      buttonRootId: 'ton-connect-button'
    });
    console.log('🔧 TonConnect initialized with manifest:', '/tonconnect-manifest.yml');
  }
  return tonConnectInstance;
};

export const getTonConnect = () => {
  if (!tonConnectInstance) {
    throw new Error('TonConnect not initialized. Call initTonConnect first.');
  }
  return tonConnectInstance;
};

export default {
  initTonConnect,
  getTonConnect
};
