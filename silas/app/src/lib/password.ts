export interface Strength {
  /** 0 (empty) to 4 (strong). */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  bits: number;
}

const COMMON = ["password", "123456", "qwerty", "letmein", "welcome", "admin", "iloveyou", "monkey", "dragon", "abc123"];

export function strength(password: string): Strength {
  if (!password) return { score: 0, label: "", bits: 0 };
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/[0-9]/.test(password)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(password)) pool += 33;
  const distinct = new Set(password).size;
  let bits = Math.log2(Math.max(pool, 2)) * Math.min(password.length, distinct * 2);
  const lower = password.toLowerCase();
  if (COMMON.some((word) => lower.includes(word))) bits = Math.min(bits, 20);
  bits = Math.round(bits);
  if (bits < 36) return { score: 1, label: "Weak", bits };
  if (bits < 60) return { score: 2, label: "Fair", bits };
  if (bits < 80) return { score: 3, label: "Good", bits };
  return { score: 4, label: "Strong", bits };
}
