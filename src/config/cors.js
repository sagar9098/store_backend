import { config, production } from './env.js';
export function isAllowedOrigin(origin, {clientUrl = config.clientUrl, port = config.port, productionMode = production} = {}) {
  if (origin === clientUrl) return true;
  if (productionMode) return false;
  try {
    const url = new URL(origin);
    const client = new URL(clientUrl);
    return url.origin === origin && url.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
      [client.port || (client.protocol === 'https:' ? '443' : '80'), String(port)].includes(url.port || '80');
  } catch {
    return false;
  }
}
export const corsOptions = {
  origin: (origin, callback) => callback(null, !origin || isAllowedOrigin(origin)),
  credentials: true
};
