# Melt Antarctica — Steam wrapper contract (BUILD R24)

The game is a static web build. Steam features activate only inside a
desktop wrapper that injects a bridge before the bundle runs. The
browser build never fakes Steam state: Settings reports
"browser build" until a bridge connects.

## What the wrapper must provide

Inject before the game script:

```js
window.__STEAM_BRIDGE__ = {
  isAvailable(),            // Steamworks initialised?
  unlockAchievement(name),  // ISteamUserStats achievement by API name
  setStat(name, value),     // integer stat; wrapper stores + uploads
  cloudSaveWrite(payload),  // exported save JSON -> Steam Cloud
  cloudSaveRead(),          // -> payload string or null
};
```

Suggested shell: Electron or Tauri + a Steamworks binding
(e.g. steamworks.js / greenworks) with the game's Steam app id.
The wrapper owns the app id, overlay, depot packaging, and
Steamworks partner-site configuration. None of that lives in this
repo, and no Steam credentials belong here.

## Achievements (define these API names in Steamworks)

| In-game id | Steamworks API name |
|---|---|
| a_deposit | ACH_FIRST_DEPOSIT |
| a_100 | ACH_GETTING_WARM |
| a_cavern | ACH_IT_WAS_ALREADY_HERE |
| a_cavern_all | ACH_TUNNEL_RAT |
| a_relic | ACH_FINDERS_KEEPERS |
| a_relic10 | ACH_CURATOR |
| a_crate | ACH_LOCKED_CRATE |
| a_deep | ACH_HALFWAY_DOWN |
| a_heaters | ACH_HEATER_FLEET |
| a_orbital | ACH_DEATH_RAY_FRIENDLY |
| a_wake | ACH_GOOD_MORNING |
| a_25 | ACH_QUARTER_THAWED |

Source of truth in code: `STEAM_ACHIEVEMENT_NAMES` in `src/steam.ts`.
Unlocks fire from the same `checkAchievements()` path as the in-game
toasts; godmode never unlocks.

## Stats

`STAT_CELLS_MELTED`, `STAT_DEPOSITS`, `STAT_CAVERNS_FOUND` (integers),
written at most every 30 s alongside cloud save.

## Cloud saves

Payload is the existing save-export JSON (`exportSave()`), so cloud,
download, copy/paste and file import all share one format.
`cloudSaveWrite` is called on persist, throttled to 30 s.
On launch the wrapper may compare `cloudSaveRead()` with the local
save and offer the newer one through the normal import path;
the game does not silently overwrite a local expedition.
Steam Auto-Cloud over the wrapper's save directory is an acceptable
alternative if the wrapper mirrors the payload to a file.

## Already in the game (R24)

- Controller: standard mapping, move/look/melt/interact/charge/
  recall/journal/pause, full menu + shop navigation (D-pad/A/B),
  prompts switch with the active device.
- Display: fullscreen toggle, resolution scale 50–125%, FOV 60–100,
  quality presets, fps readout with measured zone.
- Controls: mouse + controller sensitivity, invert Y, remappable
  keys (conflicts swap), bindings persist in the save.
- Accessibility: subtitles for lore and audio cues, colourblind-safe
  markers (Okabe-Ito blue X, white outline, ◆ objective), guided
  60-second onboarding with skip/replay.
- Performance guard: capped meshes/particles/intervals, instancing,
  distance culling; settings setters are static (no per-frame cost).

## Wrapper checklist (not done in this repo)

- [ ] Steam app id + partner site: achievements, stats, cloud quota
- [ ] Desktop shell with bridge injection + overlay
- [ ] Depot build from the packaged `index.html` + `assets/`
- [ ] Store page assets, capsule art, trailer
- [ ] Verify achievements/cloud on a Steam test account
