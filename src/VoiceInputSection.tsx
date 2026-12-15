// Speech Recognition tab, Voice Input section. The editable microphone
// shortcut lives in the chat plugin's centralized Settings → Shortcuts tab;
// this card keeps the voice-interrupt (barge-in) preference. The micShortcut
// pref and OS global registration are still owned by this plugin's
// MicShortcutController, which re-registers from "ui-prefs-changed".
//
// The shared localStorage "companion:ui" blob is read-merged (never
// overwritten) so the other owners' keys survive (hideChat — chat plugin),
// and the event payload carries the full blob because the controller
// re-registers from every event.

import { useEffect, useState } from "react";
import type { PluginContext } from "@companion-lab/plugin";
import { tauriEmit, tauriListen } from "./tauri";
import { loadUiPrefs, UI_PREFS_EVENT } from "./ui-prefs";

export function VoiceInputSection({ ctx }: { ctx: PluginContext }) {
  const [prefs, setPrefs] = useState<Required<ReturnType<typeof loadUiPrefs>>>(loadUiPrefs);
  const { FormField, SectionCard, Button } = ctx.ui as Record<string, any>;

  const apply = (patch: Partial<ReturnType<typeof loadUiPrefs>>) => {
    // Read-merge-write: the blob is shared with the host and other plugins.
    const next = { ...loadUiPrefs(), ...patch };
    setPrefs(next);
    try {
      localStorage.setItem("companion:ui", JSON.stringify(next));
    } catch {
      /* ignore */
    }
    void tauriEmit(UI_PREFS_EVENT, next).catch(() => {});
  };

  // Live sync when the other window saves (the chat panel applies barge-in
  // and the controller re-registers the shortcut from the same event; the
  // section only reflects the new state). Registration results (success
  // clears the banner, failure shows it) arrive on the status event.
  useEffect(() => {
    let off: (() => void) | null = null;
    tauriListen<Record<string, unknown>>(UI_PREFS_EVENT, (p) => {
      setPrefs({ ...loadUiPrefs(), ...p });
    })
      .then((f) => {
        off = f;
      })
      .catch(() => {});
    return () => {
      off?.();
    };
  }, []);

  return (
    <SectionCard title="Voice Input">
      <FormField
        label="Voice interrupt"
        hint="Talk while the avatar speaks to cut it off. Your words become the next message."
      >
        <div style={{ display: "flex", gap: 8 }}>
          <Button variant={prefs.bargeIn !== false ? "primary" : "secondary"} onClick={() => apply({ bargeIn: true })}>
            On
          </Button>
          <Button variant={prefs.bargeIn === false ? "primary" : "secondary"} onClick={() => apply({ bargeIn: false })}>
            Off
          </Button>
        </div>
      </FormField>
    </SectionCard>
  );
}
