// BUILD R24 Steam readiness: the wrapper/Steamworks bridge contract.
//
// The browser build has no Steamworks access and does not pretend to:
// every call below is a no-op until a desktop wrapper (Electron/Tauri
// + a Steamworks binding such as steamworks.js, or a native shell)
// injects `window.__STEAM_BRIDGE__` before the game bundle runs.
// The wrapper owns: Steam app id, achievement/stat definitions in
// Steamworks, cloud-save file sync (Steam Auto-Cloud or ISteamRemote
// Storage), overlay, and depot packaging. See STEAM.md for the full
// checklist. Achievement ids here must match the Steamworks names.

export interface SteamBridge {
  /** True only when the wrapper has initialised Steamworks. */
  isAvailable(): boolean;
  /** Unlock a Steam achievement by its Steamworks API name. */
  unlockAchievement(apiName: string): void;
  /** Set an integer Steam stat (wrapper stores + uploads). */
  setStat(apiName: string, value: number): void;
  /** Write the exported save JSON to Steam Cloud. */
  cloudSaveWrite(payload: string): void;
  /** Read the cloud save JSON, or null when none exists. */
  cloudSaveRead(): string | null;
}

/** In-game achievement id -> Steamworks API name. */
export const STEAM_ACHIEVEMENT_NAMES: Record<string, string> = {
  a_deposit: "ACH_FIRST_DEPOSIT",
  a_100: "ACH_GETTING_WARM",
  a_cavern: "ACH_IT_WAS_ALREADY_HERE",
  a_cavern_all: "ACH_TUNNEL_RAT",
  a_relic: "ACH_FINDERS_KEEPERS",
  a_relic10: "ACH_CURATOR",
  a_crate: "ACH_LOCKED_CRATE",
  a_deep: "ACH_HALFWAY_DOWN",
  a_heaters: "ACH_HEATER_FLEET",
  a_orbital: "ACH_DEATH_RAY_FRIENDLY",
  a_wake: "ACH_GOOD_MORNING",
  a_25: "ACH_QUARTER_THAWED",
};

function bridge(): SteamBridge | null {
  const w = window as unknown as { __STEAM_BRIDGE__?: SteamBridge };
  const b = w.__STEAM_BRIDGE__;
  if (!b || typeof b.isAvailable !== "function") return null;
  try {
    return b.isAvailable() ? b : null;
  } catch {
    return null;
  }
}

export const steam = {
  /** Connected only inside a Steam wrapper; false in the browser. */
  get connected(): boolean {
    return bridge() !== null;
  },
  unlockAchievement(inGameId: string) {
    const name = STEAM_ACHIEVEMENT_NAMES[inGameId];
    if (!name) return;
    try { bridge()?.unlockAchievement(name); } catch { /* wrapper fault: game continues */ }
  },
  setStat(apiName: string, value: number) {
    try { bridge()?.setStat(apiName, Math.floor(value)); } catch { /* see above */ }
  },
  cloudSaveWrite(payload: string) {
    try { bridge()?.cloudSaveWrite(payload); } catch { /* see above */ }
  },
  cloudSaveRead(): string | null {
    try { return bridge()?.cloudSaveRead() ?? null; } catch { return null; }
  },
};
