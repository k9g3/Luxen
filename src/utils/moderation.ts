export const BLUEPRINT_LIMITS = {
  ID_MAX: 128,
  USERNAME_MIN: 3,
  USERNAME_MAX: 30,
  FULL_NAME_MIN: 1,
  FULL_NAME_MAX: 60,
  ROLE_MAX: 60,
  LOCATION_MAX: 80,
  BIO_MAX: 280,
  CAPTION_MIN: 1,
  CAPTION_MAX: 1000,
  COMMENT_MIN: 1,
  COMMENT_MAX: 500,
  MESSAGE_MIN: 1,
  MESSAGE_MAX: 1000,
  REPORT_DETAILS_MAX: 500,
  AVATAR_URL_MAX: 350000,
  IMAGE_URL_MAX: 500000,
  VIDEO_URL_MAX: 750000,
} as const;

export const USERNAME_PATTERN = /^[a-z0-9._]+$/;
export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;

const ABUSIVE_PATTERNS: RegExp[] = [
  /\b(kill\s+yourself|kys|die\s+in\s+a\s+fire)\b/i,
  /\b(f+u+c+k+\s*you|b+i+t+c+h+|c+u+n+t+|n+i+g+g+[ae]+r*|f+a+g+g*o+t+)\b/i,
  /\b(doxx|swat\s+you|send\s+nudes|crypto\s+giveaway|free\s+airdrop)\b/i,
  /(?:https?:\/\/\S+\s*){3,}/i,
];

const rateBuckets = new Map<string, number[]>();

export function sanitizeText(value: string, maxLength: number): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function normalizeUsername(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9._]/g, '')
    .replace(/\.{2,}/g, '.')
    .slice(0, BLUEPRINT_LIMITS.USERNAME_MAX);
}

export function validateUsername(username: string): { valid: boolean; error?: string } {
  if (username.length < BLUEPRINT_LIMITS.USERNAME_MIN) {
    return {
      valid: false,
      error: `Username must be at least ${BLUEPRINT_LIMITS.USERNAME_MIN} characters.`,
    };
  }
  if (username.length > BLUEPRINT_LIMITS.USERNAME_MAX) {
    return {
      valid: false,
      error: `Username cannot exceed ${BLUEPRINT_LIMITS.USERNAME_MAX} characters.`,
    };
  }
  if (!USERNAME_PATTERN.test(username)) {
    return {
      valid: false,
      error: 'Use only lowercase letters, numbers, dots, and underscores.',
    };
  }
  return { valid: true };
}

export function checkAbusiveContent(rawText: string): { ok: boolean; reason?: string } {
  const text = rawText.trim();
  if (!text) return { ok: true };

  for (const pattern of ABUSIVE_PATTERNS) {
    if (pattern.test(text)) {
      return {
        ok: false,
        reason:
          'This message violates LUXEN community standards (harassment, hate speech, or spam links).',
      };
    }
  }

  // Flood guard: 14+ identical consecutive characters
  if (/(.)\1{13,}/.test(text)) {
    return {
      ok: false,
      reason: 'Repeated character flooding detected. Please refine your text.',
    };
  }

  return { ok: true };
}

export function checkRateLimit(
  actionKey: string,
  maxActions: number,
  windowMs: number
): { allowed: boolean; waitSeconds: number } {
  const now = Date.now();
  const existing = rateBuckets.get(actionKey) || [];
  const recent = existing.filter((ts) => now - ts < windowMs);

  if (recent.length >= maxActions) {
    const oldest = recent[0];
    const waitMs = Math.max(1000, windowMs - (now - oldest));
    rateBuckets.set(actionKey, recent);
    return { allowed: false, waitSeconds: Math.ceil(waitMs / 1000) };
  }

  recent.push(now);
  rateBuckets.set(actionKey, recent);
  return { allowed: true, waitSeconds: 0 };
}

export function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LX';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export async function compressImageDataUrl(
  sourceUrl: string,
  maxDimension: number,
  maxBytes: number,
  squareCrop = false
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const natW = img.naturalWidth || 400;
      const natH = img.naturalHeight || 400;

      let sx = 0;
      let sy = 0;
      let sw = natW;
      let sh = natH;
      let outW = natW;
      let outH = natH;

      if (squareCrop) {
        const side = Math.min(natW, natH);
        sx = (natW - side) / 2;
        sy = (natH - side) / 2;
        sw = side;
        sh = side;
        outW = Math.min(maxDimension, side);
        outH = outW;
      } else {
        const scale = Math.min(1, maxDimension / Math.max(natW, natH));
        outW = Math.max(1, Math.round(natW * scale));
        outH = Math.max(1, Math.round(natH * scale));
      }

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(sourceUrl);
        return;
      }

      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

      const qualities = [0.85, 0.72, 0.58, 0.45];
      for (const q of qualities) {
        const out = canvas.toDataURL('image/jpeg', q);
        if (out.length <= maxBytes) {
          resolve(out);
          return;
        }
      }
      resolve(canvas.toDataURL('image/jpeg', 0.35));
    };
    img.onerror = () => resolve(sourceUrl);
    img.src = sourceUrl;
  });
}

export function formatRelativeTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  let ms: number;
  if (typeof ts === 'number') {
    ms = ts;
  } else if (ts instanceof Date) {
    ms = ts.getTime();
  } else if (
    typeof ts === 'object' &&
    ts !== null &&
    'toMillis' in ts &&
    typeof (ts as { toMillis: () => number }).toMillis === 'function'
  ) {
    ms = (ts as { toMillis: () => number }).toMillis();
  } else {
    return 'Just now';
  }

  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ms).toLocaleDateString();
}
