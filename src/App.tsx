import { useCallback, useEffect, useRef, useState } from "react";
import { Game, type Hud, type Overlay, type Toast } from "./engine";
import {
  TOOLS, RADIUS_LEVELS, RADIUS_COSTS, BATTERY_LEVELS, BATTERY_COSTS,
  TANK_LEVELS, TANK_COSTS, INV_LEVELS, INV_COSTS, LIFT_COSTS, LAMP_COSTS,
  LAB_COSTS, SONAR_COST, PIPELINE_COST, CHARGE_COST, heaterRate,
  FINDS, LORE, ACHIEVEMENTS, CAVERNS, fmt, money, TOTAL_KM3,
} from "./data";

// Melt Antarctica: first-person incremental melting game.
// Fully static: all state lives in localStorage, no server dependency.

export function App() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [overlay, setOverlay] = useState<Overlay>("start");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [banner, setBanner] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [soundStatus, setSoundStatus] = useState<string | null>(null);
  const [shopTab, setShopTab] = useState<"sell" | "upgrades">("sell");
  const [touchUI, setTouchUI] = useState(false);
  const bannerTimer = useRef<number>(0);

  useEffect(() => {
    if (!hostRef.current || gameRef.current) return;
    const game = new Game(hostRef.current, {
      onHud: setHud,
      onToast: (t) => {
        setToasts((prev) => [...prev.slice(-3), t]);
        window.setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== t.id)), 5600);
      },
      onBanner: (text) => {
        setBanner(text);
        window.clearTimeout(bannerTimer.current);
        bannerTimer.current = window.setTimeout(() => setBanner(null), 4600);
      },
      onOverlay: setOverlay,
    });
    gameRef.current = game;
    const onTouch = () => setTouchUI(true);
    window.addEventListener("touchstart", onTouch, { once: true });
    return () => {
      window.removeEventListener("touchstart", onTouch);
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  const g = gameRef.current;
  const save = g?.save;
  const playing = overlay === "playing";

  const shopRow = useCallback((
    id: string, name: string, levelLabel: string, desc: string,
    cost: number | null, maxed = false, iconTier?: number,
  ) => {
    const funding = save?.funding ?? 0;
    return (
      <div key={id} className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-3 py-2.5">
        {iconTier !== undefined && (
          <div className="shrink-0 rounded-lg bg-[rgba(56,182,211,0.1)] p-1.5" aria-hidden>
            <ToolIcon tier={iconTier} size={44} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="truncate text-sm font-bold">{name}</span>
            <span className="shrink-0 text-xs font-semibold text-[var(--accent)]">{levelLabel}</span>
          </div>
          <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">{desc}</p>
        </div>
        {maxed || cost === null ? (
          <span className="shrink-0 rounded-lg bg-[var(--border)] px-3 py-2 text-xs font-bold text-[var(--dim)]">MAX</span>
        ) : (
          <button
            type="button"
            aria-label={"Buy " + name + " for " + money(cost)}
            onClick={() => gameRef.current?.buy(id)}
            disabled={funding < cost}
            className={
              "tnum shrink-0 rounded-lg px-3 py-2 text-sm font-extrabold transition " +
              (funding >= cost
                ? "bg-[var(--heat)] text-[#3a2400] hover:brightness-110 active:scale-95"
                : "cursor-not-allowed bg-[var(--border)] text-[var(--dim)]")
            }
          >
            {money(cost)}
          </button>
        )}
      </div>
    );
  }, [save?.funding]);

  const bar = (label: string, value: string, frac: number, color: string) => (
    <div className="w-44">
      <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider text-[#cfe6f5]">
        <span>{label}</span>
        <span className="tnum">{value}</span>
      </div>
      <div className="mt-0.5 h-2.5 overflow-hidden rounded-full bg-[rgba(8,24,40,0.75)] ring-1 ring-[rgba(160,210,240,0.35)]">
        <div className="h-full rounded-full transition-all" style={{ width: Math.min(1, Math.max(0, frac)) * 100 + "%", background: color }} />
      </div>
    </div>
  );

  const journalEntries = [
    ...FINDS.map((f) => ({ id: f.id, title: f.name, text: f.text, kind: "Relic", value: f.value })),
    ...Object.values(LORE).map((l) => ({ id: l.id, title: l.title, text: l.text, kind: "Log", value: 0 })),
  ];

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0a1626] text-[var(--text)] select-none">
      <div ref={hostRef} className="absolute inset-0" role="application"
        aria-label="Melt Antarctica first-person game. Click to play, WASD to walk, mouse to look, hold mouse to melt ice." />

      <div aria-hidden className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            "radial-gradient(ellipse 118% 92% at 50% 42%, transparent 58%, rgba(6,18,36,0.34) 100%)," +
            "linear-gradient(180deg, rgba(70,110,180,0.06) 0%, transparent 34%, transparent 78%, rgba(10,30,58,0.14) 100%)",
        }} />
      <div aria-hidden className="pointer-events-none absolute bottom-1.5 right-2 z-20 text-[10px] font-bold tracking-widest text-white/45">
        BUILD R13
      </div>

      {/* crosshair */}
      {playing && (
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_6px_rgba(0,0,0,0.9)] ring-1 ring-black/40" />
        </div>
      )}

      {/* HUD */}
      {hud && overlay !== "start" && (
        <>
          <div className="pointer-events-none absolute left-4 top-4 rounded-xl border border-[rgba(160,210,240,0.16)] bg-[rgba(6,18,32,0.55)] px-3.5 py-2.5 backdrop-blur-sm">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#9fc6dd]">Funding</div>
            <div className="tnum text-2xl font-black leading-none text-[var(--heat)]">{money(hud.funding)}</div>
            <div className="tnum mt-1 text-xs font-semibold text-[#cfe6f5]">
              {hud.layerName} · {hud.depthM.toLocaleString()} m · {(hud.meltedPct * 100).toFixed(1)}% melted
            </div>
            {hud.expedition > 0 && (
              <div className="mt-0.5 text-xs font-bold text-[var(--heat)]">
                Expedition {hud.expedition + 1} · sales x{hud.prestigeMult.toFixed(1)}
              </div>
            )}
          </div>

          <div className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full border border-[rgba(160,210,240,0.16)] bg-[rgba(6,18,32,0.5)] px-4 py-1.5 text-[13px] font-bold text-[#e6f4fb] backdrop-blur-sm">
            {hud.objective}
          </div>

          <div className="pointer-events-none absolute bottom-4 left-4 flex flex-col gap-2 rounded-xl border border-[rgba(160,210,240,0.16)] bg-[rgba(6,18,32,0.55)] px-3.5 py-3 backdrop-blur-sm">
            {bar("Tank — meltwater",
              fmt(hud.tankLitres) + " / " + fmt(hud.tankMax) + " L",
              hud.tankLitres / hud.tankMax,
              hud.tankFull ? "#ffb020" : "#2dd4bf")}
            <div className="tnum -mt-1 text-xs font-semibold text-[#cfe6f5]">
              {hud.tankLitres > 0.5
                ? "Worth " + money(hud.tankValue) + " (" + money(hud.tankPricePerLitre) + "/L)"
                : "Melt ice to collect water to sell"}
            </div>
            {bar("Battery",
              Math.ceil(hud.battery) + "s",
              hud.battery / hud.batteryMax,
              hud.batteryLow ? "#ff7a1a" : "#38b6d3")}
            {hud.liftLvl > 0 && (
              <div className={"tnum text-xs font-bold " + (hud.lifting ? "text-[var(--heat)]" : "text-[#9fc6dd]")}>
                {hud.lifting ? "Jetpack lifting · battery draining" : "Jetpack ready · hold Space in the air"}
              </div>
            )}
            <div className="tnum text-xs font-semibold text-[#cfe6f5]">
              Finds pouch {hud.invCount}/{hud.invMax}
              {hud.invValue > 0 ? " · " + money(hud.invValue) : ""}
              {hud.keys > 0 ? " · Keys " + hud.keys + "/2" : ""}
            </div>
          </div>

          <div className="pointer-events-none absolute bottom-4 right-4 rounded-xl bg-[rgba(6,18,32,0.62)] px-3.5 py-2.5 text-right backdrop-blur-sm">
            <div className="flex items-center justify-end gap-2">
              {save && <ToolIcon tier={save.toolTier} size={30} />}
              <span className="text-sm font-extrabold">{hud.toolName}</span>
            </div>
            <div className="tnum text-xs font-semibold text-[#cfe6f5]">
              {fmt(hud.toolDps)} melt/s · Charges ×{hud.charges} (Q)
            </div>
            <div className="mt-0.5 hidden text-[11px] font-medium text-[#9fc6dd] md:block">
              WASD walk · Shift sprint · Space jump / jetpack (hold) · E interact · R recall · J journal
            </div>
          </div>

          {hud.prompt && playing && (
            <div className="pointer-events-none absolute bottom-28 left-1/2 -translate-x-1/2 rounded-xl bg-[rgba(6,18,32,0.82)] px-4 py-2 text-sm font-extrabold text-white shadow-lg">
              {hud.prompt}
            </div>
          )}
          {hud.tankFull && playing && (
            <div className="pointer-events-none absolute left-1/2 top-16 -translate-x-1/2 rounded-xl bg-[var(--heat)] px-4 py-2 text-sm font-black text-[#3a2400] shadow-lg">
              Tank full ({fmt(hud.tankMax)} L). Sell the water at the terminal.
            </div>
          )}
          {hud.batteryLow && playing && !hud.tankFull && (
            <div className="pointer-events-none absolute left-1/2 top-16 -translate-x-1/2 rounded-xl bg-[#ff7a1a] px-4 py-2 text-sm font-black text-[#331500] shadow-lg">
              Battery low. Recharge at the terminal.
            </div>
          )}
        </>
      )}

      {banner && (
        <div className="toast-in pointer-events-none absolute inset-x-0 top-24 flex justify-center px-4">
          <div className="max-w-lg rounded-xl bg-[rgba(6,20,36,0.88)] px-4 py-2.5 text-center text-sm font-bold text-[#cfeefb] shadow-lg">
            {banner}
          </div>
        </div>
      )}

      {/* touch controls */}
      {touchUI && playing && <TouchControls game={() => gameRef.current} />}

      {/* toasts */}
      <div className="pointer-events-none absolute bottom-24 right-4 z-40 flex w-[min(350px,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="toast-in rounded-xl border border-[var(--border)] bg-[rgba(10,26,43,0.94)] px-4 py-3 shadow-xl">
            <div className="text-sm font-extrabold text-[var(--heat)]">{t.title}</div>
            <div className="mt-0.5 text-sm leading-snug">{t.body}</div>
          </div>
        ))}
      </div>

      {/* start / pause */}
      {(overlay === "start" || overlay === "paused") && save && (
        <div className="absolute inset-0 z-50 flex items-end justify-start p-3 sm:p-4">
          <div className="toast-in max-h-[88dvh] w-full max-w-[302px] overflow-y-auto rounded-2xl border border-[rgba(160,210,240,0.24)] bg-[rgba(10,26,43,0.8)] p-3.5 shadow-2xl backdrop-blur-md">
            <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
              {overlay === "start" ? "Antarctica · one hair dryer" : "Paused"}
            </div>
            <h1 className="mt-0.5 text-[27px] font-black leading-none tracking-tight">Melt Antarctica</h1>
            <p className="mt-1.5 text-[13px] leading-snug text-[var(--dim)]">
              Melt into the ice at the red X, sell the meltwater by the litre at the terminal.
              Deeper water pays more. Something is sleeping at the bottom.
            </p>
            {save.cellsMelted > 0 && (
              <p className="tnum mt-2 text-sm font-bold text-[#cfe6f5]">
                Expedition in progress: {fmt(save.cellsMelted)} m³ melted · {money(save.funding)} funding ·{" "}
                {save.journal.length}/{journalEntries.length} journal
              </p>
            )}
            <button type="button" onClick={() => g?.startPlaying()}
              className="mt-3 w-full rounded-xl bg-[var(--heat)] px-4 py-2.5 text-[17px] font-black text-[#3a2400] transition hover:brightness-110 active:scale-[0.98]">
              {overlay === "start" ? (save.cellsMelted > 0 ? "Continue melting" : "Click to play") : "Resume"}
            </button>
            <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11.5px] leading-snug text-[var(--dim)]">
              <span><b className="text-[var(--text)]">WASD</b> walk</span>
              <span><b className="text-[var(--text)]">Mouse</b> look</span>
              <span><b className="text-[var(--text)]">Hold click / F</b> melt ice</span>
              <span><b className="text-[var(--text)]">Shift</b> sprint</span>
              <span><b className="text-[var(--text)]">Space</b> jump / jetpack (hold, once bought)</span>
              <span><b className="text-[var(--text)]">E</b> terminal, crate, Sleeper</span>
              <span><b className="text-[var(--text)]">Q</b> thermal charge blast</span>
              <span><b className="text-[var(--text)]">R</b> recall to station</span>
              <span><b className="text-[var(--text)]">J</b> journal</span>
              <span><b className="text-[var(--text)]">Esc</b> pause</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-sm font-bold text-[var(--dim)]">
                Quality
                <select aria-label="Graphics quality" value={save.quality}
                  onChange={(e) => g?.setQuality(e.target.value as SaveQuality)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface2)] px-2 py-1.5 text-sm font-bold text-[var(--text)]">
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
              <label className="flex items-center gap-2 text-sm font-bold text-[var(--dim)]">
                Volume
                <input type="range" min={0} max={1} step={0.05} value={save.volume} aria-label="Sound volume"
                  onChange={(e) => g?.setVolume(Number(e.target.value))}
                  className="w-24 accent-[var(--accent)]" />
              </label>
              <button type="button" onClick={() => g?.toggleSound()} aria-label={save.sound ? "Mute sound" : "Unmute sound"}
                className={"rounded-lg border px-3 py-1.5 text-sm font-bold " +
                  (save.sound
                    ? "border-[var(--melt)] bg-[rgba(45,212,191,0.14)] text-[var(--melt)]"
                    : "border-[#7a2e2e] bg-[rgba(176,58,58,0.14)] text-[#ff9a9a]")}>
                {save.sound ? "Sound ON" : "Sound OFF"}
              </button>
              <button type="button" aria-label="Test sound"
                onClick={() => {
                  setSoundStatus("Starting sound…");
                  void gameRef.current?.testSound().then((st) => {
                    setSoundStatus(st
                      ? "Engine " + st.context + " · master " + st.masterGain +
                        " · loops " + (st.loops.join(", ") || "none") +
                        (st.lastError ? " · " + st.lastError : "")
                      : "Engine unavailable");
                  });
                }}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm font-bold">
                Test sound
              </button>
              <button type="button" onClick={() => g?.openJournal()}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface2)] px-3 py-1.5 text-sm font-bold">
                Journal
              </button>
              {hud && <span className="tnum ml-auto text-xs font-semibold text-[var(--dim)]">{hud.frameMs.toFixed(1)} ms/frame</span>}
            </div>
            {soundStatus && (
              <p className="tnum mt-2 text-[11px] font-semibold text-[var(--melt)]" role="status">{soundStatus}</p>
            )}
            {overlay === "paused" && (
              confirmReset ? (
                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={() => setConfirmReset(false)}
                    className="flex-1 rounded-xl border border-[var(--border)] px-4 py-2.5 font-bold">Keep melting</button>
                  <button type="button" onClick={() => { setConfirmReset(false); g?.hardReset(); }}
                    className="flex-1 rounded-xl bg-[#b03a3a] px-4 py-2.5 font-black text-white">Reset everything</button>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmReset(true)}
                  className="mt-4 w-full rounded-xl border border-[#7a2e2e] px-4 py-2.5 text-sm font-bold text-[#ff9a9a] hover:bg-[#3a1616]">
                  Reset expedition
                </button>
              )
            )}
            <p className="mt-3 text-[11px] leading-snug text-[var(--dim)]">
              Three.js. Tool models: Poly Haven, Quaternius and CreativeTrio via
              Poly Pizza (all CC0). Sky/PBR: Poly Haven + ambientCG (CC0).
              Sounds: OpenGameArt (CC0). Saves in this browser.
            </p>
          </div>
        </div>
      )}

      {/* terminal shop */}
      {overlay === "shop" && save && hud && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[rgba(4,12,22,0.55)] p-4">
          <div className="toast-in flex max-h-[92dvh] w-full max-w-xl flex-col rounded-2xl border border-[var(--border)] bg-[rgba(10,26,43,0.96)] shadow-2xl backdrop-blur">
            <div className="flex items-start justify-between gap-3 px-5 pt-5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--accent)]">Station terminal</div>
                <h2 className="text-2xl font-black">Sell &amp; upgrade</h2>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dim)]">Funding</div>
                <div className="tnum text-2xl font-black leading-none text-[var(--heat)]">{money(save.funding)}</div>
              </div>
            </div>
            <div className="flex gap-1 px-5 pt-3" role="tablist" aria-label="Terminal tabs">
              {(["sell", "upgrades"] as const).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={shopTab === t} onClick={() => setShopTab(t)}
                  className={"flex-1 rounded-lg px-3 py-2 text-sm font-extrabold capitalize transition " +
                    (shopTab === t ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)] hover:bg-[var(--surface2)]")}>
                  {t}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
              {shopTab === "sell" && (
                <div className="flex flex-col gap-3">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-4 py-3">
                    <div className="flex items-baseline justify-between">
                      <span className="font-extrabold">Meltwater tank</span>
                      <span className="tnum font-black text-[var(--melt)]">{fmt(save.tankUnits)} / {fmt(hud.tankMax)} L</span>
                    </div>
                    <div className="mt-2 h-3 overflow-hidden rounded-full bg-[rgba(8,24,40,0.8)]">
                      <div className="h-full rounded-full bg-[var(--melt)] transition-all"
                        style={{ width: (save.tankUnits / hud.tankMax) * 100 + "%" }} />
                    </div>
                    <p className="tnum mt-2 text-sm text-[var(--dim)]">
                      {save.tankUnits > 0.5
                        ? <>Sells for <b className="text-[var(--text)]">{money(hud.tankValue)}</b> at {money(hud.tankPricePerLitre)}/L average. Deeper, older water pays more per litre.</>
                        : "Empty. Melt ice to fill it. Surface water pays $1/L, bedrock water $20/L."}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface2)] px-4 py-3">
                    <div className="flex items-baseline justify-between">
                      <span className="font-extrabold">Finds pouch</span>
                      <span className="tnum font-black text-[var(--heat)]">{save.inventory.length}/{hud.invMax} · {money(hud.invValue)}</span>
                    </div>
                    {save.inventory.length === 0 ? (
                      <p className="mt-1 text-sm text-[var(--dim)]">No specimens or relics yet. They pop out of melted ice; walk over them to collect.</p>
                    ) : (
                      <ul className="mt-1.5 space-y-0.5 text-sm text-[var(--dim)]">
                        {save.inventory.slice(0, 8).map((inv, i) => (
                          <li key={i} className="tnum flex justify-between"><span>{inv.name}</span><span>{money(inv.value)}</span></li>
                        ))}
                        {save.inventory.length > 8 && <li>…and {save.inventory.length - 8} more</li>}
                      </ul>
                    )}
                  </div>
                  <button type="button" onClick={() => g?.sellAll()}
                    aria-label="Sell meltwater and finds, recharge battery"
                    className="w-full rounded-xl bg-[var(--heat)] px-4 py-3.5 text-lg font-black text-[#3a2400] transition hover:brightness-110 active:scale-[0.98]">
                    Sell water &amp; finds
                    <span className="tnum ml-2">+{money(hud.tankValue + hud.invValue)}</span>
                  </button>
                  <p className="text-center text-xs text-[var(--dim)]">Selling also recharges your battery to full.</p>
                  {save.heaters > 0 && (
                    <p className="tnum text-center text-xs font-semibold text-[var(--dim)]">
                      {save.heaters} Drift Catcher Melter{save.heaters > 1 ? "s" : ""} on the south edge selling water at {money(save.heaters * heaterRate(save.toolTier))}/s
                    </p>
                  )}
                </div>
              )}
              {shopTab === "upgrades" && (
                <div className="flex flex-col gap-2">
                  {save.toolTier < TOOLS.length - 1
                    ? shopRow("tool", (TOOLS[save.toolTier + 1] as (typeof TOOLS)[number]).name, "Tool tier " + (save.toolTier + 2),
                        (TOOLS[save.toolTier + 1] as (typeof TOOLS)[number]).desc + " " + fmt((TOOLS[save.toolTier + 1] as (typeof TOOLS)[number]).dps) + " melt/s (now " + fmt(hud.toolDps) + ").",
                        (TOOLS[save.toolTier + 1] as (typeof TOOLS)[number]).cost, false, save.toolTier + 1)
                    : shopRow("tool", hud.toolName, "Tool tier " + (save.toolTier + 1), "A small sun in a sturdy jar.", null, true, save.toolTier)}
                  {shopRow("radius", "Melt Radius", "Lv " + (save.radiusLvl + 1),
                    "Wider heat cone. Radius " + (RADIUS_LEVELS[save.radiusLvl] as number).toFixed(2) +
                    (save.radiusLvl < RADIUS_COSTS.length ? " to " + (RADIUS_LEVELS[save.radiusLvl + 1] as number).toFixed(2) + " m." : " m."),
                    save.radiusLvl < RADIUS_COSTS.length ? (RADIUS_COSTS[save.radiusLvl] as number) : null,
                    save.radiusLvl >= RADIUS_COSTS.length)}
                  {shopRow("tank", "Water Tank", "Lv " + (save.tankLvl + 1),
                    "Carry more meltwater before selling. " + fmt(hud.tankMax) + " L" +
                    (save.tankLvl < TANK_COSTS.length ? " to " + fmt(TANK_LEVELS[save.tankLvl + 1] as number) + " L." : "."),
                    save.tankLvl < TANK_COSTS.length ? (TANK_COSTS[save.tankLvl] as number) : null,
                    save.tankLvl >= TANK_COSTS.length)}
                  {shopRow("battery", "Battery Pack", "Lv " + (save.batteryLvl + 1),
                    "Melt longer between station trips. " + hud.batteryMax + "s" +
                    (save.batteryLvl < BATTERY_COSTS.length ? " to " + (BATTERY_LEVELS[save.batteryLvl + 1] as number) + "s." : "."),
                    save.batteryLvl < BATTERY_COSTS.length ? (BATTERY_COSTS[save.batteryLvl] as number) : null,
                    save.batteryLvl >= BATTERY_COSTS.length)}
                  {shopRow("inventory", "Finds Pouch", "Lv " + (save.invLvl + 1),
                    "Carry more specimens and relics. " + hud.invMax + " slots" +
                    (save.invLvl < INV_COSTS.length ? " to " + (INV_LEVELS[save.invLvl + 1] as number) + "." : "."),
                    save.invLvl < INV_COSTS.length ? (INV_COSTS[save.invLvl] as number) : null,
                    save.invLvl >= INV_COSTS.length)}
                  {shopRow("lift", "Thermal Lift Jetpack", save.liftLvl === 0 ? "New" : "Mk " + save.liftLvl,
                    save.liftLvl === 0
                      ? "Jetpack for the pit. Jump, then hold Space to rise out (drains battery)."
                      : "Mk II: stronger lift, gentler battery drain. Hold Space to fly.",
                    save.liftLvl < LIFT_COSTS.length ? (LIFT_COSTS[save.liftLvl] as number) : null,
                    save.liftLvl >= LIFT_COSTS.length)}
                  {shopRow("lamp", "Helmet Lamp", "Lv " + save.lampLvl,
                    "Light for the dark depths and caverns.",
                    save.lampLvl < LAMP_COSTS.length ? (LAMP_COSTS[save.lampLvl] as number) : null,
                    save.lampLvl >= LAMP_COSTS.length)}
                  {shopRow("heaters", "Drift Catcher Melter", "×" + save.heaters,
                    "Industrial snow melter deployed in the row along the south edge of the melt zone, scoop facing the drift wind. Traps blowing snow, melts it, sells the water. " + money(heaterRate(save.toolTier)) + "/s each" +
                    (save.heaters > 0 ? ", " + money(heaterRate(save.toolTier) * save.heaters) + "/s total." : "."),
                    g?.heaterCost() ?? null)}
                  {shopRow("lab", "Purification Lab", "Lv " + save.labLvl,
                    "Water and finds sell for x" + Math.pow(1.6, save.labLvl).toFixed(2) +
                    (save.labLvl < LAB_COSTS.length ? ", next x" + Math.pow(1.6, save.labLvl + 1).toFixed(2) + " per litre and per find." : "."),
                    save.labLvl < LAB_COSTS.length ? (LAB_COSTS[save.labLvl] as number) : null,
                    save.labLvl >= LAB_COSTS.length)}
                  {shopRow("charge", "Thermal Charge", "×" + save.charges,
                    "Blast basalt inclusions and sealed ice. Aim and press Q.",
                    CHARGE_COST)}
                  {!save.sonar && shopRow("sonar", "Sonar Array", "New",
                    "Gold pings mark relics and hidden caverns through solid ice.",
                    SONAR_COST)}
                  {!save.pipeline && shopRow("pipeline", "Meltwater Pipeline", "New",
                    "Auto-sells your tank water as it fills and tops up your battery. No more trips.",
                    PIPELINE_COST)}
                </div>
              )}
            </div>
            <div className="px-5 pb-5 pt-2">
              <button type="button" onClick={() => g?.closeToGame()}
                className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-black text-[var(--on-accent)] transition hover:brightness-110 active:scale-[0.98]">
                Back to the ice
              </button>
            </div>
          </div>
        </div>
      )}

      {/* journal */}
      {overlay === "journal" && save && hud && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[rgba(4,12,22,0.55)] p-4">
          <div className="toast-in flex max-h-[92dvh] w-full max-w-xl flex-col rounded-2xl border border-[var(--border)] bg-[rgba(10,26,43,0.96)] shadow-2xl backdrop-blur">
            <div className="px-5 pt-5">
              <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--accent)]">Expedition journal</div>
              <h2 className="text-2xl font-black">{save.journal.length}/{journalEntries.length} entries</h2>
              <p className="tnum mt-1 text-sm text-[var(--dim)]">
                Caverns found {save.cavernsFound.length}/{CAVERNS.length} · {fmt(save.cellsMelted)} m³ melted ·{" "}
                {fmt(TOTAL_KM3 * (1 - hud.meltedPct))} km³ of ice remaining · {money(save.earned)} earned all-time
              </p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
              <div className="flex flex-col gap-2">
                {journalEntries.map((e) => {
                  const found = save.journal.includes(e.id);
                  return (
                    <div key={e.id} className={"rounded-xl border px-3 py-2.5 " + (found ? "border-[var(--border)] bg-[var(--surface2)]" : "border-[var(--border)] opacity-55")}>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-bold">{found ? e.title : "Undiscovered"}</span>
                        <span className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-[var(--accent)]">
                          {e.kind}{found && e.value > 0 ? " · " + money(e.value) : ""}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">
                        {found ? e.text : e.kind === "Log" ? "Somewhere in the caverns." : "Buried in the ice."}
                      </p>
                    </div>
                  );
                })}
                <h3 className="px-1 pt-2 text-sm font-extrabold">Achievements</h3>
                {ACHIEVEMENTS.map((a) => {
                  const got = save.achievements.includes(a.id);
                  return (
                    <div key={a.id} className={"flex items-center gap-3 rounded-xl border px-3 py-2 " + (got ? "border-[var(--heat)] bg-[var(--surface2)]" : "border-[var(--border)] opacity-55")}>
                      <span aria-hidden className={"flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black " + (got ? "bg-[var(--heat)] text-[#3a2400]" : "bg-[var(--border)] text-[var(--dim)]")}>
                        {got ? "✓" : "?"}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold">{a.name}</div>
                        <div className="text-xs text-[var(--dim)]">{a.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="px-5 pb-5 pt-2">
              <button type="button" onClick={() => g?.closeToGame()}
                className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-black text-[var(--on-accent)] transition hover:brightness-110 active:scale-[0.98]">
                Back to the ice
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ending */}
      {overlay === "ending" && save && hud && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[rgba(4,12,22,0.6)] p-4">
          <div className="toast-in w-full max-w-md rounded-2xl border border-[var(--border)] bg-[rgba(10,26,43,0.96)] p-6 shadow-2xl backdrop-blur">
            <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--accent)]">Bedrock chamber</div>
            <h2 className="mt-1 text-3xl font-black">The Sleeper wakes</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
              The last ice falls away. A vast, gentle eye opens in the dark, regarding you, your hair dryer,
              and the warm caverns it dreamed into the ice over a million years. It does not seem angry.
              It seems relieved. Somewhere above, the meltwater you sold sparkles in the polar light.
            </p>
            <div className="tnum mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[var(--surface2)] px-2 py-2.5">
                <div className="text-lg font-black">{(hud.meltedPct * 100).toFixed(1)}%</div>
                <div className="text-[11px] font-bold uppercase text-[var(--dim)]">Melted</div>
              </div>
              <div className="rounded-xl bg-[var(--surface2)] px-2 py-2.5">
                <div className="text-lg font-black">{save.journal.length}/{journalEntries.length}</div>
                <div className="text-[11px] font-bold uppercase text-[var(--dim)]">Journal</div>
              </div>
              <div className="rounded-xl bg-[var(--surface2)] px-2 py-2.5">
                <div className="text-lg font-black">{save.cavernsFound.length}/{CAVERNS.length}</div>
                <div className="text-[11px] font-bold uppercase text-[var(--dim)]">Caverns</div>
              </div>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={() => g?.keepMelting()}
                className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-black text-[var(--on-accent)]">
                Keep melting (finish the continent)
              </button>
              <button type="button" onClick={() => g?.newExpedition()}
                className="w-full rounded-xl border border-[var(--heat)] px-4 py-3 font-black text-[var(--heat)]">
                New expedition (ice refreezes, sales x{(1 + 0.5 * (save.expedition + 1)).toFixed(1)})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type SaveQuality = "low" | "medium" | "high";


/** Silhouette icons matching the seven hero tool viewmodels. */
function ToolIcon({ tier, size }: { tier: number; size: number }) {
  const common = {
    width: size, height: size, viewBox: "0 0 64 64", fill: "none",
    "aria-hidden": true, focusable: false,
  } as const;
  switch (tier) {
    case 0: return ( // hair dryer
      <svg {...common}><path d="M8 18h26l14 5v8l-14 5H20l-3 16h-8l2-16H8z" fill="#f06414"/><rect x="44" y="22" width="12" height="9" rx="2" fill="#35302c"/><circle cx="15" cy="27" r="5" fill="#7a2c05"/><path d="M12 52c2 4 8 3 9 8" stroke="#8fb3c7" strokeWidth="3" strokeLinecap="round"/></svg>
    );
    case 1: return ( // heat gun
      <svg {...common}><path d="M10 16h28l8 4v14l-8 4H22l-2 14h-9l1-14h-2z" fill="#f2b01e"/><rect x="42" y="21" width="14" height="12" rx="2" fill="#9fb2c4"/><rect x="14" y="20" width="16" height="8" rx="2" fill="#26282c"/><circle cx="52" cy="27" r="3" fill="#ff8a2a"/></svg>
    );
    case 2: return ( // lamp rig
      <svg {...common}><path d="M32 8l10 16H22z" fill="#d94f14"/><path d="M12 20l9 14H3zM52 20l9 14H43z" fill="#d94f14" opacity="0.75"/><circle cx="32" cy="21" r="4" fill="#ffc46b"/><circle cx="12" cy="31" r="3" fill="#ffc46b"/><circle cx="52" cy="31" r="3" fill="#ffc46b"/><path d="M32 24v14M14 34l10 8M50 34L40 42" stroke="#4a5560" strokeWidth="4"/><rect x="24" y="42" width="16" height="14" rx="3" fill="#2c343c"/><circle cx="32" cy="49" r="4" fill="#2dd4bf"/></svg>
    );
    case 3: return ( // geothermal tap
      <svg {...common}><rect x="12" y="18" width="34" height="24" rx="10" fill="#5a4a3c"/><path d="M20 18v24M32 18v24M44 18v24" stroke="#b08a3e" strokeWidth="3"/><path d="M46 26h10l-3 8h-7z" fill="#a85f38"/><circle cx="24" cy="12" r="7" fill="#f2ead8" stroke="#b08a3e" strokeWidth="3"/><path d="M24 12l4-4" stroke="#c22e1c" strokeWidth="2.5" strokeLinecap="round"/><path d="M24 42l-3 12h9l-2-12" fill="#7a5230"/></svg>
    );
    case 4: return ( // volcano vent
      <svg {...common}><path d="M14 14l16-6 18 8 4 18-10 12H24L12 34z" fill="#35302e"/><path d="M20 20l10 8-6 8M38 16l-4 12 10 6" stroke="#ff4d00" strokeWidth="3.5" strokeLinecap="round"/><path d="M48 26h10l-4 10h-8z" fill="#17141c"/><circle cx="54" cy="31" r="3.5" fill="#ff4d00"/><path d="M26 46l-3 10h9l-2-10" fill="#35302e"/></svg>
    );
    case 5: return ( // orbital mirrors
      <svg {...common}><path d="M18 24h26l10 6-10 6H24l-2 14h-8l1-14h3z" fill="#e8edf2"/><path d="M8 12l16 6-4 6L6 18zM56 8l-14 8 4 6 14-6z" fill="#123a6e"/><circle cx="50" cy="30" r="4" fill="#ffe9a8"/><ellipse cx="50" cy="30" rx="10" ry="5" stroke="#38e0d3" strokeWidth="2.5"/><rect x="24" y="27" width="14" height="7" rx="2" fill="#38b6d3"/></svg>
    );
    default: return ( // captured star
      <svg {...common}><rect x="14" y="16" width="32" height="30" rx="8" fill="#cfe9ff" opacity="0.35"/><path d="M30 22l3.5 6.5L40 31l-6.5 2.5L30 40l-3.5-6.5L20 31l6.5-2.5z" fill="#ffd98a"/><ellipse cx="30" cy="31" rx="20" ry="8" stroke="#b08a3e" strokeWidth="3" transform="rotate(-18 30 31)"/><rect x="10" y="24" width="7" height="14" rx="2" fill="#3a3f4a"/><rect x="43" y="24" width="7" height="14" rx="2" fill="#3a3f4a"/><path d="M50 28h8l-3 7h-5z" fill="#b08a3e"/><path d="M26 46l-3 10h9l-2-10" fill="#3a3f4a"/></svg>
    );
  }
}

function TouchControls({ game }: { game: () => Game | null }) {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const lookRef = useRef<{ x: number; y: number } | null>(null);
  return (
    <>
      <div
        ref={joyRef}
        aria-label="Move joystick"
        className="absolute bottom-36 left-4 z-30 h-28 w-28 rounded-full border border-white/30 bg-white/10 backdrop-blur-sm"
        onTouchStart={(e) => e.preventDefault()}
        onTouchMove={(e) => {
          const t = e.touches[0];
          const rect = joyRef.current?.getBoundingClientRect();
          if (!t || !rect) return;
          const dx = (t.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
          const dy = (t.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
          game()?.setTouchMove(Math.max(-1, Math.min(1, dx)), Math.max(-1, Math.min(1, dy)));
        }}
        onTouchEnd={() => game()?.setTouchMove(0, 0)}
      >
        <div className="absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/35" />
      </div>
      <div
        aria-label="Look area"
        className="absolute bottom-36 right-4 z-30 h-28 w-36 rounded-2xl border border-white/20 bg-white/5"
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) lookRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchMove={(e) => {
          const t = e.touches[0];
          if (!t || !lookRef.current) return;
          game()?.touchLook(t.clientX - lookRef.current.x, t.clientY - lookRef.current.y);
          lookRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={() => { lookRef.current = null; }}
      />
      <div className="absolute bottom-4 left-1/2 z-30 flex -translate-x-1/2 gap-2 pb-safe">
        <button type="button" aria-label="Hold to melt"
          className="rounded-full bg-[var(--heat)] px-6 py-3.5 font-black text-[#3a2400] active:brightness-125"
          onTouchStart={(e) => { e.preventDefault(); game()?.setTouchMelt(true); }}
          onTouchEnd={() => game()?.setTouchMelt(false)}>
          MELT
        </button>
        <button type="button" aria-label="Jump"
          className="rounded-full bg-white/20 px-5 py-3.5 font-black text-white backdrop-blur-sm"
          onTouchStart={(e) => { e.preventDefault(); game()?.touchJump(); }}>
          JUMP
        </button>
        <button type="button" aria-label="Interact"
          className="rounded-full bg-white/20 px-5 py-3.5 font-black text-white backdrop-blur-sm"
          onTouchStart={(e) => { e.preventDefault(); game()?.touchInteract(); }}>
          USE
        </button>
      </div>
    </>
  );
}
