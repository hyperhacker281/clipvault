import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { DeviceStage } from "./DeviceStage";
import {
  DEVICES,
  formatBytes,
  otherDevices,
  seedClips,
  timeAgo,
  timeLeft,
  type Clip,
  type DeviceName,
  type ClipKind,
} from "./data";

type Filter = "all" | ClipKind;

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "text", label: "Text" },
  { value: "image", label: "Images" },
  { value: "file", label: "Files" },
];

const HOUR = 60 * 60 * 1000;
const looksLikeCode = (text: string) =>
  /(^|\n)\s*(curl|npm|git|const|let|await|node|\$)\b|[{};=<>]/.test(text);

async function copyPlainText(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    if (!copied) throw new Error("copy failed");
  }
}

function Screenshot() {
  return (
    <div className="shot" aria-hidden="true">
      <div className="shot-bar">
        <i />
        <i />
        <i />
      </div>
      <div className="shot-body">
        <div className="shot-side">
          <span />
          <span />
          <span />
        </div>
        <div className="shot-main">
          <b />
          <div className="shot-grid">
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>
    </div>
  );
}

function ClipCard({
  clip,
  now,
  fresh,
  copied,
  onCopy,
  onPin,
  onDelete,
}: {
  clip: Clip;
  now: number;
  fresh: boolean;
  copied: boolean;
  onCopy: (clip: Clip) => void;
  onPin: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const urgent = clip.expiresAt !== null && clip.expiresAt - now < 6 * HOUR;
  const copyLabel = clip.kind === "text" ? "Copy" : "Copy name";

  return (
    <li
      className={`clip${fresh ? " clip-fresh" : ""}${copied ? " clip-copied" : ""}`}
      data-testid="clip"
      data-kind={clip.kind}
    >
      <div className="clip-meta">
        <span className={`device-mark device-${clip.device.toLowerCase()}`} aria-hidden="true" />
        <span className="clip-device">{clip.device}</span>
        <span className="clip-time">{timeAgo(clip.createdAt, now)}</span>
        {clip.pinned && <span className="pill pill-pin">Pinned</span>}
        <span className={`clip-expiry${urgent ? " urgent" : ""}`}>
          {clip.expiresAt === null ? "kept" : timeLeft(clip.expiresAt, now)}
        </span>
      </div>

      {clip.kind === "text" && (
        <div className={`clip-text${clip.mono ? " mono" : ""}`}>{clip.text}</div>
      )}

      {clip.kind === "image" && (
        <div className="clip-image">
          <Screenshot />
          <div className="clip-file-meta">
            <span>{clip.filename}</span>
            <span>{formatBytes(clip.size ?? 0)}</span>
          </div>
        </div>
      )}

      {clip.kind === "file" && (
        <div className="clip-file">
          <span className="file-icon" aria-hidden="true">
            {(clip.filename?.split(".").at(-1) || "FILE").toUpperCase().slice(0, 4)}
          </span>
          <span className="clip-file-name">{clip.filename}</span>
          <span className="clip-file-size">{formatBytes(clip.size ?? 0)}</span>
        </div>
      )}

      <div className="clip-actions">
        <button type="button" className="text-button" onClick={() => onCopy(clip)}>
          {copied ? "Copied" : copyLabel}
        </button>
        <button type="button" className="text-button" onClick={() => onPin(clip.id)}>
          {clip.pinned ? "Unpin" : "Pin"}
        </button>
        <button
          type="button"
          className="text-button text-button-quiet"
          onClick={() => onDelete(clip.id)}
        >
          Delete
        </button>
      </div>
    </li>
  );
}

export function SyncBench({ notify }: { notify: (message: string) => void }) {
  const [clips, setClips] = useState<Clip[]>(() => seedClips());
  const [from, setFrom] = useState<DeviceName>("Laptop");
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(false);
  const [freshId, setFreshId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const busy = useRef(false);
  const timers = useRef<number[]>([]);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    const clock = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => {
      window.clearInterval(clock);
      for (const timer of timers.current) window.clearTimeout(timer);
    };
  }, []);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return clips
      .filter((clip) => filter === "all" || clip.kind === filter)
      .filter((clip) => {
        if (!needle) return true;
        return [clip.text, clip.filename, clip.device]
          .filter(Boolean)
          .some((field) => field!.toLowerCase().includes(needle));
      })
      .sort(
        (a, b) =>
          Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt,
      );
  }, [clips, filter, query]);

  /** Put one new clip on all four screens and in the shared, searchable history. */
  function publishClip(clip: Clip) {
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    const timer = window.setTimeout(() => {
      setClips((current) => [clip, ...current]);
      setSending(false);
      setFreshId(clip.id);
      busy.current = false;
      const recipients = otherDevices(clip.device);
      const names = `${recipients.slice(0, -1).join(", ")} and ${recipients.at(-1)}`;
      notify(`Sent from ${clip.device} to ${names}.`);
      timers.current.push(window.setTimeout(() => setFreshId(null), 1800));
    }, 380);
    timers.current.push(timer);
  }

  /** A file stays local: only its user-selected name, type and size enter this demo. */
  function sendFile(device: DeviceName, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setFrom(device);
    const created = Date.now();
    publishClip({
      id: `file-${created}-${Math.random().toString(36).slice(2, 7)}`,
      kind: file.type.startsWith("image/") ? "image" : "file",
      device,
      filename: file.name,
      size: file.size,
      pinned: false,
      createdAt: created,
      expiresAt: created + 24 * HOUR,
    });
  }

  function sendClip(event: FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) {
      notify("Write or paste something first.");
      return;
    }
    if (busy.current) return;
    const repeat = clips.some(
      (clip) =>
        clip.kind === "text" &&
        clip.text?.trim() === text &&
        Date.now() - clip.createdAt < 30_000,
    );
    if (repeat) {
      setDraft("");
      notify("That clip is already at the top of your history.");
      return;
    }
    const created = Date.now();
    publishClip({
      id: `clip-${created}-${Math.random().toString(36).slice(2, 7)}`,
      kind: "text",
      device: from,
      text,
      pinned: false,
      createdAt: created,
      expiresAt: created + 24 * HOUR,
      mono: looksLikeCode(text),
    });
    setDraft("");
  }

  async function copyClip(clip: Clip) {
    const text = clip.kind === "text" ? clip.text ?? "" : clip.filename ?? "";
    try {
      await copyPlainText(text);
      setCopiedId(clip.id);
      notify(clip.kind === "text" ? "Copied to this browser." : "File name copied.");
      timers.current.push(window.setTimeout(() => setCopiedId(null), 1600));
    } catch {
      notify("This browser blocked the clipboard. Select the text to copy it.");
    }
  }

  function pinClip(id: string) {
    setClips((current) =>
      current.map((clip) =>
        clip.id === id
          ? {
              ...clip,
              pinned: !clip.pinned,
              expiresAt: clip.pinned ? Date.now() + 24 * HOUR : null,
            }
          : clip,
      ),
    );
    const target = clips.find((clip) => clip.id === id);
    notify(target?.pinned ? "Unpinned. The 24-hour timer restarts." : "Pinned. Kept until you unpin it.");
  }

  function deleteClip(id: string) {
    setClips((current) => current.filter((clip) => clip.id !== id));
    notify("Clip deleted from this demo.");
  }

  function useSample() {
    setDraft("Design review moved to 14:30. The Zoom link is in the invite.");
    document.getElementById("clip-text")?.focus();
  }

  return (
    <>
      <DeviceStage
        clips={clips}
        selected={from}
        freshId={freshId}
        copiedId={copiedId}
        now={now}
        fileInputs={fileInputs}
        onSelect={setFrom}
        onText={(device) => {
          setFrom(device);
          document.getElementById("clip-text")?.focus();
        }}
        onFile={sendFile}
        onCopy={copyClip}
      />
      <div className="bench">
      <div className="bench-main">
        <div className="bench-bar">
          <div className="presence" aria-label="Devices online">
            {DEVICES.map((device) => (
              <span key={device} className="presence-item">
                <span
                  className={`device-mark device-${device.toLowerCase()}`}
                  aria-hidden="true"
                />
                {device}
                {device === "Laptop" && <small>this browser</small>}
              </span>
            ))}
          </div>
          <span className="live-note">
            <span className="live-dot" aria-hidden="true" />
            4 devices online
          </span>
        </div>

        <div className="history-tools">
          <div className="filters" role="group" aria-label="Filter clips">
            {FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`filter${filter === option.value ? " is-on" : ""}`}
                aria-pressed={filter === option.value}
                onClick={() => setFilter(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <label className="search">
            <span className="sr-only">Search clips</span>
            <input
              type="search"
              placeholder="Search history"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
        </div>

        <ul className="clip-list" aria-label="Clipboard history">
          {visible.map((clip) => (
            <ClipCard
              key={clip.id}
              clip={clip}
              now={now}
              fresh={clip.id === freshId}
              copied={clip.id === copiedId}
              onCopy={copyClip}
              onPin={pinClip}
              onDelete={deleteClip}
            />
          ))}
        </ul>

        {visible.length === 0 && (
          <div className="empty">
            <p>Nothing in this view.</p>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setFilter("all");
                setQuery("");
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      <form className="composer" onSubmit={sendClip}>
        <div className="composer-title">
          <h3>Send a clip</h3>
          <span>24 h</span>
        </div>
        <fieldset className="from">
          <legend>From</legend>
          <div className="device-choice">
            {DEVICES.map((device) => (
              <button
                key={device}
                type="button"
                className={`device-button${from === device ? " is-on" : ""}`}
                aria-pressed={from === device}
                onClick={() => setFrom(device)}
              >
                <span
                  className={`device-mark device-${device.toLowerCase()}`}
                  aria-hidden="true"
                />
                {device}
              </button>
            ))}
          </div>
        </fieldset>
        <label className="field" htmlFor="clip-text">
          <span>Clip text</span>
          <textarea
            id="clip-text"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Paste a link, a note, or a command"
            rows={4}
          />
        </label>
        <button type="submit" className="button button-primary send" disabled={sending}>
          {sending ? "Sending…" : "Send clip"}
        </button>
        <p className="composer-note">
          It appears on the other three devices and in their shared history.
          Expires after 24 hours unless pinned.
        </p>
        <button type="button" className="text-button sample" onClick={useSample}>
          Use a sample
        </button>
        <button type="button" className="text-button sample" onClick={() => fileInputs.current[from]?.click()}>
          Attach a file from {from}
        </button>
      </form>
      </div>
    </>
  );
}
