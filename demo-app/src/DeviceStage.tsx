import type { ChangeEvent, RefObject } from "react";
import { DEVICES, timeAgo, type Clip, type DeviceName } from "./data";

/** The four little hardware surfaces share the parent's clipboard state. */
export function DeviceStage({
  clips,
  selected,
  freshId,
  copiedId,
  now,
  fileInputs,
  onSelect,
  onText,
  onFile,
  onCopy,
}: {
  clips: Clip[];
  selected: DeviceName;
  freshId: string | null;
  copiedId: string | null;
  now: number;
  fileInputs: RefObject<Record<string, HTMLInputElement | null>>;
  onSelect: (device: DeviceName) => void;
  onText: (device: DeviceName) => void;
  onFile: (device: DeviceName, event: ChangeEvent<HTMLInputElement>) => void;
  onCopy: (clip: Clip) => void;
}) {
  const latest = clips.slice(0, 2);
  const fresh = clips.find((clip) => clip.id === freshId);

  return (
    <section className="device-stage" aria-label="Four-device clipboard sync playground">
      <div className="device-stage-head">
        <div>
          <span className="stage-kicker">Live hand-off</span>
          <h3>Your desk. One clipboard.</h3>
        </div>
        <span className="sync-status" role="status" aria-live="polite">
          <span className="live-dot" aria-hidden="true" />
          {fresh ? `${fresh.device} synced to 3 devices` : "4 devices · end-to-end demo"}
        </span>
      </div>

      <div className={`device-floor${freshId ? " is-syncing" : ""}`}>
        <div className={`sync-flight sync-from-${selected.toLowerCase()}`} aria-hidden="true">
          <i /><i /><i />
        </div>
        {DEVICES.map((device) => {
          const isFresh = Boolean(freshId);
          const isSender = fresh?.device === device;
          return (
            <article
              className={`device-unit unit-${device.toLowerCase()}${selected === device ? " is-selected" : ""}${isFresh ? " just-synced" : ""}`}
              key={device}
              data-testid="demo-device"
              data-device={device}
            >
              <button
                type="button"
                className="device-name"
                aria-pressed={selected === device}
                onClick={() => onSelect(device)}
                title={`Compose from ${device}`}
              >
                <span className={`device-mark device-${device.toLowerCase()}`} aria-hidden="true" />
                <strong>{device}</strong>
                <span className="device-online">{isFresh ? (isSender ? "sent" : "received") : "online"}</span>
              </button>

              <div className="hardware" aria-label={`${device} preview`}>
                <div className="hardware-screen">
                  <div className="tiny-osbar">
                    <span className="tiny-logo" aria-hidden="true">▢</span>
                    <span>ClipVault</span>
                    <span className="tiny-wifi" aria-hidden="true">⌁</span>
                  </div>
                  <div className="device-clips">
                    {latest.length === 0 && <p className="device-empty">Copy something here.</p>}
                    {latest.map((clip) => (
                      <button
                        type="button"
                        className={`device-clip${clip.id === freshId ? " device-clip-new" : ""}`}
                        key={clip.id}
                        onClick={() => onCopy(clip)}
                        title={`Copy ${clip.kind === "text" ? "text" : "file name"} from ${device}`}
                      >
                        <span className="device-clip-top">
                          <span>{clip.kind === "text" ? "Text" : clip.kind === "image" ? "Image" : "File"}</span>
                          <time>{timeAgo(clip.createdAt, now)}</time>
                        </span>
                        <span className={`device-clip-body${clip.mono ? " is-code" : ""}`}>
                          {clip.kind === "text" ? clip.text : clip.filename}
                        </span>
                        <span className="device-clip-from">{clip.device}{copiedId === clip.id ? " · copied" : ""}</span>
                      </button>
                    ))}
                  </div>
                  <div className="device-home" aria-hidden="true" />
                </div>
                {(device === "Laptop" || device === "MacBook") && <div className="laptop-base" aria-hidden="true"><i /></div>}
              </div>

              <div className="device-actions">
                <button type="button" onClick={() => onText(device)}>
                  <span aria-hidden="true">T</span> Text
                </button>
                <button type="button" onClick={() => fileInputs.current[device]?.click()}>
                  <span aria-hidden="true">＋</span> Attach file
                </button>
                <input
                  className="file-picker"
                  type="file"
                  tabIndex={-1}
                  aria-label={`Attach a file from ${device}`}
                  ref={(input) => { fileInputs.current[device] = input; }}
                  onChange={(event) => onFile(device, event)}
                />
              </div>
            </article>
          );
        })}
      </div>
      <p className="stage-instruction">Choose <strong>Text</strong> on any device or attach a file. It lands on every screen, then stays searchable in the shared history below.</p>
    </section>
  );
}
