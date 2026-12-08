export const DEVICES = ["Phone", "Laptop", "MacBook", "iPad"] as const;
export type DeviceName = (typeof DEVICES)[number];

export type ClipKind = "text" | "image" | "file";

export type Clip = {
  id: string;
  kind: ClipKind;
  device: DeviceName;
  text?: string;
  filename?: string;
  size?: number;
  pinned: boolean;
  createdAt: number;
  expiresAt: number | null;
  mono?: boolean;
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export function seedClips(now = Date.now()): Clip[] {
  return [
    {
      id: "seed-gate-code",
      kind: "text",
      device: "Phone",
      text: "Studio gate code is 4417. I'll change it on Friday.",
      pinned: false,
      createdAt: now - 8 * MINUTE,
      expiresAt: now + 2 * HOUR,
    },
    {
      id: "seed-curl",
      kind: "text",
      device: "Laptop",
      text: "curl -s https://clipvault.local/api/clips/latest.txt | pbcopy",
      pinned: false,
      createdAt: now - 24 * MINUTE,
      expiresAt: now + 23 * HOUR,
      mono: true,
    },
    {
      id: "seed-screenshot",
      kind: "image",
      device: "iPad",
      filename: "dashboard-review.png",
      size: 184_320,
      pinned: false,
      createdAt: now - 41 * MINUTE,
      expiresAt: now + 24 * HOUR,
    },
    {
      id: "seed-brief",
      kind: "file",
      device: "Laptop",
      filename: "product-brief.pdf",
      size: 1_248_000,
      pinned: true,
      createdAt: now - 3 * HOUR,
      expiresAt: null,
    },
    {
      id: "seed-type-scale",
      kind: "text",
      device: "Phone",
      text: "https://example.com/design/type-scale\n\nSection headings land at 44 px on desktop and 32 px on a phone. Body copy stays at 16 px.",
      pinned: false,
      createdAt: now - 5 * HOUR,
      expiresAt: now + 19 * HOUR,
    },
    {
      id: "seed-snippet",
      kind: "text",
      device: "MacBook",
      text: "const ttl = 24 * 60 * 60;\nawait send({ text, ttl });",
      pinned: false,
      createdAt: now - 9 * HOUR,
      expiresAt: now + 15 * HOUR,
      mono: true,
    },
  ];
}

export function timeAgo(timestamp: number, now = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
  if (seconds < 45) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

export function timeLeft(expiresAt: number, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((expiresAt - now) / MINUTE));
  if (minutes < 60) return `${minutes} min left`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} h left`;
  return `${Math.round(hours / 24)} d left`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const otherDevices = (from: DeviceName): DeviceName[] =>
  DEVICES.filter((device) => device !== from);
