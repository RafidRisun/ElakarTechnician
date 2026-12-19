// A store binary must never fall back to the development machine.
if (process.env.EAS_BUILD_PROFILE === 'production') {
  const address = new URL(process.env.EXPO_PUBLIC_API_URL || 'http://localhost');
  if (address.protocol !== 'https:' || address.pathname !== '/' || address.search ||
      address.hash || address.username || address.password ||
      /(^localhost$|^127\.|^0\.0\.0\.0$|^10\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^\[::1\]$)/.test(address.hostname)) {
    throw new Error('Set EXPO_PUBLIC_API_URL to your public HTTPS origin in the production build environment.');
  }
}
