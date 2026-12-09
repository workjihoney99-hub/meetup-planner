import "server-only";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";

export function newSecret(): string {
  return randomBytes(24).toString("base64url");
}

/** 참여자 비밀 토큰은 길고 무작위라 빠른 해시로 충분하다 */
export function hashSecret(secret: string): string {
  return createHash("sha256").update(secret).digest("hex");
}

export function secretMatches(secret: unknown, hash: string): boolean {
  if (typeof secret !== "string" || secret.length === 0) return false;
  const a = Buffer.from(hashSecret(secret), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** 사람이 고른 짧은 비밀번호는 scrypt로 해시한다 */
export function hashPin(pin: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(pin, salt, 32);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function pinMatches(pin: unknown, stored: string): boolean {
  if (typeof pin !== "string") return false;
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = scryptSync(pin, Buffer.from(saltHex, "hex"), expected.length);
  return timingSafeEqual(expected, actual);
}
