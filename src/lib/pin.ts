/** PIN хранится только как SHA-256 хеш с солью приложения */
const SALT = 'koshelek-marka:v1:';

export async function hashPin(pin: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SALT + pin));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const checkPin = async (pin: string, hash: string) => (await hashPin(pin)) === hash;
