import { randomBytes, createHash, timingSafeEqual, scrypt } from 'node:crypto';
export const token = () => randomBytes(32).toString('hex');
export const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex');
function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}
export async function hashPassword(password: string) {
  const salt = token();
  return salt + ':' + (await derive(password, salt)).toString('hex');
}
export async function verifyPassword(password: string, stored?: string) {
  const [salt, hash] = (stored ?? 'missing:').split(':');
  const key = await derive(password, salt);
  return !!hash && timingSafeEqual(key, Buffer.from(hash, 'hex'));
}
