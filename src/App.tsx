import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Game, type Hud, type Overlay, type Toast } from "./engine";
import {
  TOOLS, RADIUS_LEVELS, RADIUS_COSTS, BATTERY_LEVELS, BATTERY_COSTS,
  TANK_LEVELS, TANK_COSTS, INV_LEVELS, INV_COSTS, LIFT_COSTS, LAMP_COSTS,
  LAB_COSTS, LAB_MULT, SONAR_COST, PIPELINE_COST, PIPELINE_RATE, CHARGE_COST,
  heaterRate, prestigeMultFor, depthMeters,
  HEATER_UNITS, heaterUnitTier, heaterNextUnit, heaterNextTier,
  FINDS, LORE, ACHIEVEMENTS, CAVERNS, LAYERS, cellCenter, BRANCH_GEOMETRY,
  OX, OZ, NX, NZ, NY, fmt, money, TOTAL_KM3,
  BIND_ACTIONS, keyLabel, type BindAction, SLEEPER_CHAMBER,
} from "./data";
import { steam } from "./steam";

// Thaw Point: first-person incremental melting game.
// Fully static: all state lives in localStorage, no server dependency.


// BUILD R22 frost texture: procedural canvas, generated once at
// startup (no asset). Crystalline branching creeps in from the
// corners and edges like the Frosted Glass concept, dense at the
// corners and fading to a clear centre so text stays readable.
// Stretched over each panel by the .frost ::before layer in theme.css.
const frostTextureCache = new Map<string, string>();
function frostTexture(W = 560, H = 360, seedInit = 20261226): string {
  const key = `${W}x${H}`;
  const cached = frostTextureCache.get(key);
  if (cached) return cached;
  const S = Math.min(W, H) / 360; // branch lengths scale to the panel
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  let seed = seedInit;
  const rand = () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  ctx.lineCap = "round";
  // soft frozen glow banked in the corners and along the edges
  for (const [cx, cy] of [[0, 0], [W, 0], [0, H], [W, H]] as const) {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 260 * S + 60);
    g.addColorStop(0, "rgba(245,253,255,0.40)");
    g.addColorStop(0.45, "rgba(215,244,255,0.16)");
    g.addColorStop(1, "rgba(215,244,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  for (const [x0, y0, x1, y1] of [
    [0, 0, 0, 120], [0, H, 0, H - 120], [0, 0, 150, 0], [W, 0, W - 150, 0],
  ] as const) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, "rgba(235,250,255,0.18)");
    g.addColorStop(1, "rgba(235,250,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  // recursive crystal branch: tapering stem, side shoots at ~40 deg
  const branch = (x: number, y: number, angle: number, len: number,
    width: number, depth: number) => {
    if (len < 4 || depth > 6) return;
    const steps = 4;
    let px = x, py = y, a = angle;
    ctx.strokeStyle = `rgba(248,254,255,${0.34 + rand() * 0.36})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let i = 0; i < steps; i++) {
      a += (rand() - 0.5) * 0.16;
      px += Math.cos(a) * (len / steps);
      py += Math.sin(a) * (len / steps);
      ctx.lineTo(px, py);
      if (depth < 5 && rand() < 0.72) {
        const side = rand() < 0.5 ? -1 : 1;
        branch(px, py, a + side * (0.55 + rand() * 0.4),
          len * (0.32 + rand() * 0.3), Math.max(width * 0.62, 0.5), depth + 1);
      }
    }
    ctx.stroke();
    if (rand() < 0.8) {
      branch(px, py, a + (rand() - 0.5) * 0.5, len * 0.55,
        Math.max(width * 0.7, 0.5), depth + 1);
    }
  };
  // dense fans from each corner, reaching toward the centre
  const corners: [number, number, number][] = [
    [0, 0, Math.PI / 4], [W, 0, (3 * Math.PI) / 4],
    [0, H, -Math.PI / 4], [W, H, (-3 * Math.PI) / 4],
  ];
  for (const [cx, cy, base] of corners) {
    for (let i = 0; i < 20; i++) {
      const a = base + (rand() - 0.5) * 1.7;
      branch(cx + (rand() - 0.5) * 26, cy + (rand() - 0.5) * 26, a,
        (45 + rand() * rand() * 140) * S, 1.1 + rand() * 1.5, 0);
    }
  }
  // shorter shoots in from the edges, biased toward the corners
  for (let i = 0; i < 78; i++) {
    const edge = Math.floor(rand() * 4);
    const t = Math.pow(rand(), 1.6) * (rand() < 0.5 ? 0.5 : -0.5) + 0.5;
    let x = 0, y = 0, a = 0;
    if (edge === 0) { x = t * W; y = 0; a = Math.PI / 2; }
    else if (edge === 1) { x = t * W; y = H; a = -Math.PI / 2; }
    else if (edge === 2) { x = 0; y = t * H; a = 0; }
    else { x = W; y = t * H; a = Math.PI; }
    branch(x, y, a + (rand() - 0.5) * 1.1, (16 + rand() * rand() * 58) * S,
      0.8 + rand() * 1.1, 1);
  }
  // icy speckles, density and brightness falling off from the edges
  for (let i = 0; i < 1700; i++) {
    const x = rand() * W, y = rand() * H;
    const edgeDist = Math.min(x, W - x, y, H - y);
    const keep = Math.max(0, 1 - edgeDist / (150 * S + 30));
    if (rand() > keep * keep + 0.015) continue;
    ctx.fillStyle = `rgba(250,254,255,${0.25 + keep * 0.65})`;
    const r = 0.5 + rand() * (0.6 + keep * 1.5);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // a few four-point sparkle crystals near the corners
  for (let i = 0; i < 64; i++) {
    const [cx, cy] = corners[Math.floor(rand() * 4)] as [number, number, number];
    const x = cx + (rand() - 0.5) * 2 * Math.pow(rand(), 1.8) * 300 * (cx === 0 ? 1 : -1) * -1;
    const y = cy + (rand() - 0.5) * 2 * Math.pow(rand(), 1.8) * 210 * (cy === 0 ? 1 : -1) * -1;
    const r = 2.5 + rand() * 5;
    ctx.strokeStyle = `rgba(255,255,255,${0.5 + rand() * 0.5})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
    ctx.stroke();
  }
  // clear the centre: frost lives at corners/edges, text stays
  // readable however the texture stretches over a tall panel
  ctx.globalCompositeOperation = "destination-out";
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(1, H / W);
  const clear = ctx.createRadialGradient(0, 0, 0, 0, 0, W * 0.52);
  clear.addColorStop(0, "rgba(0,0,0,0.97)");
  clear.addColorStop(0.6, "rgba(0,0,0,0.96)");
  clear.addColorStop(0.85, "rgba(0,0,0,0.5)");
  clear.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = clear;
  ctx.fillRect(-W / 2, -W / 2, W, W);
  ctx.restore();
  ctx.globalCompositeOperation = "source-over";
  // frozen edge highlight just inside the border
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
  ctx.strokeStyle = "rgba(220,246,255,0.20)";
  ctx.lineWidth = 9;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  const url = canvas.toDataURL("image/png");
  frostTextureCache.set(key, url);
  return url;
}

export function App() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const [hud, setHud] = useState<Hud | null>(null);
  const [overlay, setOverlay] = useState<Overlay>("start");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [banner, setBanner] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [soundStatus, setSoundStatus] = useState<string | null>(null);
  const [shopTab, setShopTab] = useState<"sell" | "contracts" | "upgrades">(
    () => (new URLSearchParams(window.location.search).get("contracts") === "1" ? "contracts" : "sell"));
  const [journalTab, setJournalTab] = useState<"entries" | "achievements">("entries");
  const [importText, setImportText] = useState("");
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [touchUI, setTouchUI] = useState(false);
  const [subtitle, setSubtitle] = useState<string | null>(null);
  const [bindingAction, setBindingAction] = useState<BindAction | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const bannerTimer = useRef<number>(0);
  const subtitleTimer = useRef<number>(0);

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
      onSubtitle: (text) => {
        setSubtitle(text);
        window.clearTimeout(subtitleTimer.current);
        subtitleTimer.current = window.setTimeout(() => setSubtitle(null), 5200);
      },
    });
    gameRef.current = game;
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFs);
    const onTouch = () => setTouchUI(true);
    window.addEventListener("touchstart", onTouch, { once: true });
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      window.removeEventListener("touchstart", onTouch);
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  // BUILD R24 key rebinding: capture the next key press.
  useEffect(() => {
    if (!bindingAction) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key !== "Escape") gameRef.current?.setBinding(bindingAction, e.key);
      setBindingAction(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [bindingAction]);

  const g = gameRef.current;
  const save = g?.save;
  const playing = overlay === "playing";

  const shopRow = useCallback((
    id: string, name: string, levelLabel: string, desc: string,
    cost: number | null, maxed = false, iconTier?: number,
  ) => {
    const funding = save?.funding ?? 0;
    return (
      <div key={id} className="frost-row flex items-center gap-3 rounded-xl px-3 py-2.5">
        {iconTier !== undefined && (
          <div className="frost-row shrink-0 rounded-lg p-1.5" aria-hidden>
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
          <span className="frost-row shrink-0 rounded-lg px-3 py-2 text-xs font-bold text-[var(--dim)]">MAX</span>
        ) : (
          <button
            type="button"
            aria-label={"Buy " + name + " for " + money(cost)}
            onClick={() => gameRef.current?.buy(id)}
            disabled={funding < cost}
            className={
              "tnum shrink-0 rounded-lg px-3 py-2 text-sm font-extrabold transition " +
              (funding >= cost
                ? "bg-[var(--accent)] text-[var(--on-accent)] hover:brightness-110 active:scale-95"
                : "frost-row cursor-not-allowed text-[var(--dim)]")
            }
          >
            {money(cost)}
          </button>
        )}
      </div>
    );
  }, [save?.funding]);

  const bar = (label: string, value: string, frac: number, color: string) => (
    <div className="w-full">
      <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider text-[#cfe6f5]">
        <span>{label}</span>
        <span className="tnum">{value}</span>
      </div>
      <div className="ice-gauge mt-1 h-3.5 overflow-hidden rounded-full">
        <div className="ice-gauge-fill h-full rounded-full transition-all" style={{ width: Math.min(1, Math.max(0, frac)) * 100 + "%", backgroundColor: color }} />
      </div>
    </div>
  );

  const journalEntries = [
    ...FINDS.map((f) => ({ id: f.id, title: f.name, text: f.text, kind: "Relic", value: f.value })),
    ...Object.values(LORE).map((l) => ({ id: l.id, title: l.title, text: l.text, kind: "Log", value: 0 })),
    // BUILD R26: cavern bonus relics and branch alcove payoffs are
    // journal entries too (bonus ids were collected but unlisted)
    ...CAVERNS.filter((c) => c.bonus).map((c) => ({
      id: c.id + "-bonus", title: c.bonus?.name ?? "", text: c.bonus?.text ?? "",
      kind: "Cavern relic", value: c.bonus?.value ?? 0,
    })),
    ...BRANCH_GEOMETRY.map((g) => ({
      id: g.cav.id + "-branch", title: g.branch.payoff.name,
      text: g.branch.payoff.text + " (" + g.branch.name + " alcove.)",
      kind: "Alcove relic", value: g.branch.payoff.value,
    })),
  ];

  return (
    <div data-quality={save?.quality ?? "medium"} className="fixed inset-0 overflow-hidden bg-[#0a1626] text-[var(--text)] select-none"
      style={{
        "--frost-texture": `url(${frostTexture()})`,
        "--frost-texture-tall": `url(${frostTexture(360, 560, 20261227)})`,
      } as CSSProperties}>
      <div ref={hostRef} className="absolute inset-0" role="application"
        aria-label="Thaw Point first-person game. Click to play, WASD to walk, mouse to look, hold mouse to melt ice." />

      <div aria-hidden className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            "radial-gradient(ellipse 118% 92% at 50% 42%, transparent 58%, rgba(6,18,36,0.34) 100%)," +
            "linear-gradient(180deg, rgba(70,110,180,0.06) 0%, transparent 34%, transparent 78%, rgba(10,30,58,0.14) 100%)",
        }} />
      <div aria-hidden className="pointer-events-none absolute bottom-1.5 right-2 z-20 text-[10px] font-bold tracking-widest text-white/45">
        BUILD R31
      </div>

      {/* crosshair */}
      {playing && (
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <div className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_6px_rgba(0,0,0,0.9)] ring-1 ring-black/40" />
        </div>
      )}

      {/* HUD */}
      {hud && overlay !== "start" && overlay !== "credits" && overlay !== "settings" && (
        <>
          <div className="frost pointer-events-none absolute left-4 top-4 min-w-[210px] rounded-2xl px-4 py-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#bfe9fa]">Funding</div>
            <div className="tnum mt-0.5 text-[28px] font-black leading-none text-white">{money(hud.funding)}</div>
            <div className="tnum mt-1 text-xs font-semibold text-[#cfe6f5]">
              {hud.layerName} · {hud.depthM.toLocaleString()} m · {(hud.meltedPct * 100).toFixed(1)}% melted
            </div>
            {hud.expedition > 0 && (
              <div className="mt-0.5 text-xs font-bold text-[var(--accent)]">
                Expedition {hud.expedition + 1} · sales x{hud.prestigeMult.toFixed(2)}
              </div>
            )}
          </div>

          <div className="frost pointer-events-none absolute left-1/2 top-4 max-w-[min(560px,92vw)] -translate-x-1/2 truncate rounded-full px-5 py-2 text-center text-[13px] font-bold text-white">
            <span aria-hidden className="mr-2 font-black text-[var(--warn-soft)]">{save?.settings.colourblindMarkers ? "◆" : "✕"}</span>{hud.objective}
          </div>

          {hud.godMode && <GodPanel hud={hud} game={() => gameRef.current} />}
          {hud.godMode && hud.godMapOpen && <GodMap hud={hud} />}

          <div className="frost pointer-events-none absolute bottom-4 left-4 flex w-[min(340px,calc(100vw-2rem))] flex-col gap-2 rounded-2xl px-4 py-3.5">
            {bar("Tank — meltwater",
              fmt(hud.tankLitres) + " / " + fmt(hud.tankMax) + " L",
              hud.tankLitres / hud.tankMax,
              hud.tankFull ? "#e85d1f" : "#2dd4bf")}
            <div className="tnum -mt-1 text-xs font-semibold text-[#cfe6f5]">
              {hud.tankLitres > 0.5
                ? "Worth " + money(hud.tankValue) + " (" + money(hud.tankPricePerLitre) + "/L)"
                : "Melt ice to collect water to sell"}
            </div>
            {bar("Battery",
              Math.ceil(hud.battery) + "s",
              hud.battery / hud.batteryMax,
              hud.batteryLow ? "#e85d1f" : "#38b6d3")}
            {hud.liftLvl > 0 && (
              <div className={"tnum text-xs font-bold " + (hud.lifting ? "text-[var(--accent)]" : "text-[#9fc6dd]")}>
                {hud.lifting ? "Jetpack lifting · battery draining" : "Jetpack ready · hold Space in the air"}
              </div>
            )}
            <div className="tnum text-xs font-semibold text-[#cfe6f5]">
              Finds pouch {hud.invCount}/{hud.invMax}
              {hud.invValue > 0 ? " · " + money(hud.invValue) : ""}
              {hud.keys > 0 ? " · Keys " + hud.keys + "/2" : ""}
            </div>
          </div>

          <div className="frost pointer-events-none absolute bottom-4 right-4 rounded-2xl px-4 py-3 text-right">
            <div className="flex items-center justify-end gap-2">
              {save && <span className="frost-row inline-flex rounded-lg p-1"><ToolIcon tier={save.toolTier} size={34} /></span>}
              <span className="text-sm font-extrabold">{hud.toolName}</span>
            </div>
            <div className="tnum text-xs font-semibold text-[#cfe6f5]">
              {fmt(hud.toolDps)} melt/s · {hud.chargeAiming
                ? <span className="font-black text-[var(--warn-soft)]">Charge ready, release {hud.inputMode === "gamepad" ? "LB" : keyLabel(save?.settings.bindings.charge ?? "q")} to throw</span>
                : <>Charges ×{hud.charges} (hold {hud.inputMode === "gamepad" ? "LB" : keyLabel(save?.settings.bindings.charge ?? "q")}, release to throw)</>}
            </div>
          </div>

          {hud.prompt && playing && (
            <div className="frost pointer-events-none absolute bottom-28 left-1/2 -translate-x-1/2 rounded-full px-5 py-2 text-sm font-extrabold text-white">
              {hud.prompt}
            </div>
          )}
          {hud.tankFull && playing && (
            <div className="pointer-events-none absolute left-1/2 top-16 -translate-x-1/2 rounded-xl bg-[var(--warn)] px-4 py-2 text-sm font-black text-white shadow-lg">
              Tank full ({fmt(hud.tankMax)} L). Sell the water at the terminal.
            </div>
          )}
          {hud.batteryLow && playing && !hud.tankFull && (
            <div className="pointer-events-none absolute left-1/2 top-16 -translate-x-1/2 rounded-xl bg-[var(--warn)] px-4 py-2 text-sm font-black text-white shadow-lg">
              Battery low. Recharge at the terminal.
            </div>
          )}
        </>
      )}

      {banner && (
        <div className="toast-in pointer-events-none absolute inset-x-0 top-24 flex justify-center px-4">
          <div className="frost relative max-w-lg rounded-2xl px-5 py-2.5 text-center text-sm font-bold text-white">
            {banner}
          </div>
        </div>
      )}

      {/* BUILD R24 guided onboarding: first 60 seconds, skippable */}
      {playing && hud?.onboarding && (
        <div className="frost absolute bottom-[13.75rem] left-4 z-40 w-[min(320px,calc(100vw-2rem))] rounded-2xl px-4 py-3">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#bfe9fa]">
              First expedition · {hud.onboarding.step + 1}/{hud.onboarding.total}
            </span>
            <span className="tnum text-[11px] font-bold text-[var(--dim)]">{hud.onboarding.secondsLeft}s</span>
          </div>
          <div className="mt-0.5 text-lg font-black leading-tight">{hud.onboarding.title}</div>
          <p className="mt-0.5 text-[13px] leading-snug text-[var(--dim)]">{hud.onboarding.body}</p>
          <div className="ice-gauge mt-2 h-2 overflow-hidden rounded-full">
            <div className="ice-gauge-fill h-full rounded-full bg-[var(--accent)] transition-all"
              style={{ width: ((hud.onboarding.step) / hud.onboarding.total) * 100 + "%" }} />
          </div>
          <button type="button" aria-label="Skip guided onboarding"
            onClick={() => g?.skipOnboarding()}
            className="mt-2 rounded-lg frost-btn px-3 py-1.5 text-xs font-bold">
            Skip guidance
          </button>
        </div>
      )}

      {/* BUILD R24 subtitles: lore + audio cues */}
      {subtitle && save?.settings.subtitles && (
        <div className="pointer-events-none absolute inset-x-0 bottom-16 z-40 flex justify-center px-4" role="status">
          <p className="max-w-xl rounded-lg bg-black/72 px-4 py-2 text-center text-[15px] font-semibold leading-snug text-white">
            {subtitle}
          </p>
        </div>
      )}

      {/* touch controls */}
      {touchUI && playing && <TouchControls game={() => gameRef.current} />}

      {/* toasts */}
      <div className="pointer-events-none absolute bottom-24 right-4 z-40 flex w-[min(350px,calc(100vw-2rem))] flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="frost toast-in relative rounded-2xl px-4 py-3">
            <div className="text-sm font-extrabold text-[var(--accent)]">{t.title}</div>
            <div className="mt-0.5 text-sm leading-snug">{t.body}</div>
          </div>
        ))}
      </div>

      {/* start / pause */}
      {(overlay === "start" || overlay === "paused") && save && (
        <div className="absolute inset-0 z-50 flex items-end justify-start p-3 sm:p-4">
          <div className="frost-menu toast-in relative max-h-[88dvh] w-full max-w-[302px] overflow-y-auto rounded-2xl p-3.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.22em] frost-label">
              {overlay === "start" ? "Antarctica · one hair dryer" : "Paused"}
            </div>
            <h1 className="mt-0.5 text-[27px] font-black leading-none tracking-tight">Thaw Point</h1>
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
              className="mt-3 w-full rounded-xl bg-[var(--accent)] px-4 py-2.5 text-[17px] font-black text-[var(--on-accent)] transition hover:brightness-110 active:scale-[0.98]">
              {overlay === "start" ? (save.cellsMelted > 0 ? "Continue melting" : "Click to play") : "Resume"}
            </button>
            {hud?.inputMode === "gamepad" ? (
              <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11.5px] leading-snug text-[var(--dim)]">
                <span><b className="text-[var(--text)]">Left stick</b> walk</span>
                <span><b className="text-[var(--text)]">Right stick</b> look</span>
                <span><b className="text-[var(--text)]">Hold RT</b> melt ice</span>
                <span><b className="text-[var(--text)]">LT</b> sprint</span>
                <span><b className="text-[var(--text)]">A</b> jump / jetpack (hold, once bought)</span>
                <span><b className="text-[var(--text)]">X</b> terminal, crate, Sleeper</span>
                <span><b className="text-[var(--text)]">Hold LB</b> aim thermal charge, release to throw</span>
                <span><b className="text-[var(--text)]">RB</b> recall to station</span>
                <span><b className="text-[var(--text)]">Y</b> journal</span>
                <span><b className="text-[var(--text)]">Start / B</b> pause · menus: D-pad + A, B backs out</span>
              </div>
            ) : (
              <div className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11.5px] leading-snug text-[var(--dim)]">
                <span><b className="text-[var(--text)]">{keyLabel(save.settings.bindings.forward)}{keyLabel(save.settings.bindings.left)}{keyLabel(save.settings.bindings.back)}{keyLabel(save.settings.bindings.right)}</b> walk</span>
                <span><b className="text-[var(--text)]">Mouse</b> look</span>
                <span><b className="text-[var(--text)]">Hold click / {keyLabel(save.settings.bindings.melt)}</b> melt ice</span>
                <span><b className="text-[var(--text)]">{keyLabel(save.settings.bindings.sprint)}</b> sprint</span>
                <span><b className="text-[var(--text)]">{keyLabel(save.settings.bindings.jump)}</b> jump / jetpack (hold, once bought)</span>
                <span><b className="text-[var(--text)]">{keyLabel(save.settings.bindings.interact)}</b> terminal, crate, Sleeper</span>
                <span><b className="text-[var(--text)]">Hold {keyLabel(save.settings.bindings.charge)}</b> aim thermal charge, release to throw</span>
                <span><b className="text-[var(--text)]">{keyLabel(save.settings.bindings.recall)}</b> recall to station</span>
                <span><b className="text-[var(--text)]">{keyLabel(save.settings.bindings.journal)}</b> journal</span>
                <span><b className="text-[var(--text)]">Esc</b> pause · controller supported</span>
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-sm font-bold text-[var(--dim)]">
                Quality
                <select aria-label="Graphics quality" value={save.quality}
                  onChange={(e) => g?.setQuality(e.target.value as SaveQuality)}
                  className="rounded-lg border frost-btn px-2 py-1.5 text-sm font-bold text-[var(--text)]">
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
                    ? "border-[rgba(140,245,225,0.7)] bg-[rgba(8,74,64,0.62)] text-[#9ff7e6]"
                    : "border-[rgba(255,160,160,0.7)] bg-[rgba(90,20,20,0.62)] text-[#ffc4c4]")}>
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
                className="rounded-lg border frost-btn px-3 py-1.5 text-sm font-bold">
                Test sound
              </button>
              <button type="button" onClick={() => g?.openJournal()}
                className="rounded-lg border frost-btn px-3 py-1.5 text-sm font-bold">
                Journal
              </button>
              <button type="button" onClick={() => g?.openSettings()}
                className="rounded-lg border frost-btn px-3 py-1.5 text-sm font-bold">
                Settings
              </button>
              <button type="button" onClick={() => g?.openCredits()}
                className="rounded-lg border frost-btn px-3 py-1.5 text-sm font-bold">
                Credits
              </button>
              {hud && <span className="tnum ml-auto text-xs font-semibold text-[var(--dim)]">{Math.round(hud.fps)} fps · {hud.frameMs.toFixed(1)} ms · {hud.perfZone}</span>}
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
              Three.js. Station, yard, melters, caverns, wildlife and tool
              viewmodels are own Blender models, as credited.
              Sky/PBR: Poly Haven + ambientCG (CC0). Sounds: OpenGameArt
              (CC0). Saves in this browser.
            </p>
          </div>
        </div>
      )}

      {/* terminal shop */}
      {overlay === "shop" && save && hud && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[rgba(4,12,22,0.55)] p-4">
          <div className="frost-menu toast-in relative flex max-h-[92dvh] w-full max-w-xl flex-col rounded-2xl">
            <div className="flex items-start justify-between gap-3 px-5 pt-5">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.22em] frost-label">Station terminal</div>
                <h2 className="text-2xl font-black">Sell &amp; upgrade</h2>
              </div>
              <div className="text-right">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--dim)]">Funding</div>
                <div className="tnum text-2xl font-black leading-none text-[var(--accent)]">{money(save.funding)}</div>
              </div>
            </div>
            <div className="flex gap-1 px-5 pt-3" role="tablist" aria-label="Terminal tabs">
              {(["sell", "contracts", "upgrades"] as const).map((t) => (
                <button key={t} type="button" role="tab" aria-selected={shopTab === t} onClick={() => setShopTab(t)}
                  className={"flex-1 rounded-lg px-3 py-2 text-sm font-extrabold capitalize transition " +
                    (shopTab === t ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)] hover:frost-row")}>
                  {t}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
              {shopTab === "sell" && (
                <div className="flex flex-col gap-3">
                  <div className="frost-row rounded-xl px-4 py-3">
                    <div className="flex items-baseline justify-between">
                      <span className="font-extrabold">Meltwater tank</span>
                      <span className="tnum font-black text-[var(--melt)]">{fmt(save.tankUnits)} / {fmt(hud.tankMax)} L</span>
                    </div>
                    <div className="ice-gauge mt-2 h-3.5 overflow-hidden rounded-full">
                      <div className="ice-gauge-fill h-full rounded-full bg-[var(--melt)] transition-all"
                        style={{ width: (save.tankUnits / hud.tankMax) * 100 + "%" }} />
                    </div>
                    <p className="tnum mt-2 text-sm text-[var(--dim)]">
                      {save.tankUnits > 0.5
                        ? <>Sells for <b className="text-[var(--text)]">{money(hud.tankValue)}</b> at {money(hud.tankPricePerLitre)}/L average. Deeper, older water pays more per litre.</>
                        : "Empty. Melt ice to fill it. Surface water pays $1/L, bedrock water $5.60/L. Deeper pays more, but the ice fights back harder."}
                    </p>
                  </div>
                  <div className="frost-row rounded-xl px-4 py-3">
                    <div className="flex items-baseline justify-between">
                      <span className="font-extrabold">Finds pouch</span>
                      <span className="tnum font-black text-[var(--accent)]">{save.inventory.length}/{hud.invMax} · {money(hud.invValue)}</span>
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
                    className="w-full rounded-xl bg-[var(--accent)] px-4 py-3.5 text-lg font-black text-[var(--on-accent)] transition hover:brightness-110 active:scale-[0.98]">
                    Sell water &amp; finds
                    <span className="tnum ml-2">+{money(hud.tankValue + hud.invValue)}</span>
                  </button>
                  <p className="text-center text-xs text-[var(--dim)]">Selling also recharges your battery to full.</p>
                  {(() => {
                    const nextTool = TOOLS[save.toolTier + 1];
                    const goal = save.tankLvl === 0
                      ? { label: "Next goal: Water Tank Lv 2 (" + (TANK_LEVELS[1] as number) + " L, fewer trips)", cost: TANK_COSTS[0] as number }
                      : save.radiusLvl === 0
                        ? { label: "Next goal: Melt Radius Lv 2 (wider heat cone)", cost: RADIUS_COSTS[0] as number }
                        : nextTool
                          ? { label: "Next goal: " + nextTool.name + " (" + fmt(nextTool.dps) + " melt/s)", cost: nextTool.cost }
                          : null;
                    if (!goal) return null;
                    const frac = Math.min(1, save.funding / goal.cost);
                    return (
                      <div className="frost-row rounded-xl px-4 py-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-extrabold">{goal.label}</span>
                          <span className="tnum shrink-0 text-sm font-black text-[var(--accent)]">
                            {money(save.funding)} / {money(goal.cost)}
                          </span>
                        </div>
                        <div className="ice-gauge mt-2 h-3 overflow-hidden rounded-full">
                          <div className="ice-gauge-fill h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: frac * 100 + "%" }} />
                        </div>
                        <p className="mt-1.5 text-xs text-[var(--dim)]">
                          {frac >= 1 ? "Affordable now in the Upgrades tab." : money(goal.cost - save.funding) + " to go. Deeper water pays more per litre."}
                        </p>
                      </div>
                    );
                  })()}
                  {save.heaters > 0 && (
                    <p className="tnum text-center text-xs font-semibold text-[var(--dim)]">
                      Drift Catchers on the south edge: {Array.from({ length: Math.min(save.heaters, HEATER_UNITS) }, (_, i) =>
                        "Unit " + (i + 1) + " Tier " + heaterUnitTier(save.heaters, i)).join(" · ")}
                      {" — selling water at "}{money(save.heaters * heaterRate(save.toolTier) * 60)}/min while you play (no offline earnings)
                    </p>
                  )}
                </div>
              )}
              {shopTab === "contracts" && (
                <div className="flex flex-col gap-3">
                  <p className="text-sm leading-snug text-[var(--dim)]">
                    Research stations order meltwater by depth grade. Accept up to 2,
                    sell that grade at the terminal before the deadline, and the bonus
                    pays on top of the normal sale. Offers rotate every 4 minutes.
                    {save.contracts.completed > 0 && <> Completed so far: <b className="text-[var(--text)]">{save.contracts.completed}</b>.</>}
                  </p>
                  {save.contracts.active.length > 0 && (
                    <>
                      <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--dim)]">Active</div>
                      {save.contracts.active.map((c) => {
                        const mins = Math.max(0, Math.ceil((c.expiresAt - hud.playSec) / 60));
                        const frac = Math.min(1, c.delivered / c.litres);
                        const inTank = save.tankGrades[c.grade] ?? 0;
                        return (
                          <div key={c.id} className="frost-row rounded-xl px-4 py-3">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-extrabold">{c.station}</span>
                              <span className="tnum shrink-0 font-black text-[var(--melt)]">+{money(c.bonus)} bonus</span>
                            </div>
                            <p className="tnum mt-0.5 text-sm text-[var(--dim)]">
                              {fmt(Math.floor(c.delivered))} / {fmt(c.litres)} L of {LAYERS[c.grade]?.name} water
                              (${(LAYERS[c.grade]?.pricePerLitre ?? 0).toFixed(2)}/L) · {mins} min left
                              {inTank > 0.5 && <> · {fmt(Math.floor(inTank))} L in tank now</>}
                            </p>
                            <div className="ice-gauge mt-2 h-3 overflow-hidden rounded-full">
                              <div className="ice-gauge-fill h-full rounded-full bg-[var(--melt)] transition-all" style={{ width: frac * 100 + "%" }} />
                            </div>
                            <button type="button" aria-label={"Abandon contract from " + c.station}
                              onClick={() => g?.abandonContract(c.id)}
                              className="mt-2 rounded-lg frost-btn px-3 py-1.5 text-xs font-bold">
                              Abandon (no penalty)
                            </button>
                          </div>
                        );
                      })}
                    </>
                  )}
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--dim)]">Open offers</div>
                  {save.contracts.offers.length === 0 && (
                    <p className="text-sm text-[var(--dim)]">No offers right now. New orders rotate in every few minutes of play.</p>
                  )}
                  {save.contracts.offers.map((c) => (
                    <div key={c.id} className="frost-row rounded-xl px-4 py-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-extrabold">{c.station}</span>
                        <span className="tnum shrink-0 font-black text-[var(--melt)]">+{money(c.bonus)} bonus</span>
                      </div>
                      <p className="tnum mt-0.5 text-sm text-[var(--dim)]">
                        {fmt(c.litres)} L of {LAYERS[c.grade]?.name} water (${(LAYERS[c.grade]?.pricePerLitre ?? 0).toFixed(2)}/L),
                        12 min from acceptance. Bonus is on top of the normal sale price.
                      </p>
                      <button type="button" aria-label={"Accept contract from " + c.station}
                        disabled={save.contracts.active.length >= 2}
                        onClick={() => g?.acceptContract(c.id)}
                        className="mt-2 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm font-extrabold text-[var(--on-accent)] transition hover:brightness-110 disabled:opacity-40">
                        {save.contracts.active.length >= 2 ? "Contracts full (2 active)" : "Accept contract"}
                      </button>
                    </div>
                  ))}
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
                  {shopRow("heaters",
                    save.heaters < HEATER_UNITS
                      ? "Drift Catcher Melter"
                      : "Upgrade Drift Catcher " + (heaterNextUnit(save.heaters) + 1),
                    save.heaters < HEATER_UNITS
                      ? "Unit " + (save.heaters + 1) + " of " + HEATER_UNITS
                      : "Unit " + (heaterNextUnit(save.heaters) + 1) + " → Tier " + heaterNextTier(save.heaters),
                    "Four physical units max in the row along the south edge of the melt zone, scoops facing the drift wind. Purchases 1-4 deploy Units 1-4; after that each purchase upgrades the next unit in rotation (5 upgrades Unit 1 to Tier 2, 6 upgrades Unit 2, and so on), rebuilding it bigger and brighter. " +
                    (save.heaters < HEATER_UNITS
                      ? "Next: deploy Unit " + (save.heaters + 1) + " at Tier 1. "
                      : "Next: upgrade Unit " + (heaterNextUnit(save.heaters) + 1) + " to Tier " + heaterNextTier(save.heaters) + ". ") +
                    "Each deployment or upgrade adds " + money(heaterRate(save.toolTier) * 60) + "/min" +
                    (save.heaters > 0 ? " (" + money(heaterRate(save.toolTier) * save.heaters * 60) + "/min total)" : "") +
                    ", only while the game is open and playing. No offline earnings: time away pays nothing, and active melting always earns more.",
                    g?.heaterCost() ?? null)}
                  {shopRow("lab", "Purification Lab", "Lv " + save.labLvl,
                    "Water and finds sell for x" + Math.pow(LAB_MULT, save.labLvl).toFixed(2) +
                    (save.labLvl < LAB_COSTS.length ? ", next x" + Math.pow(LAB_MULT, save.labLvl + 1).toFixed(2) + " per litre and per find." : "."),
                    save.labLvl < LAB_COSTS.length ? (LAB_COSTS[save.labLvl] as number) : null,
                    save.labLvl >= LAB_COSTS.length)}
                  {shopRow("charge", "Thermal Charge", "×" + save.charges,
                    "Throwable blast canister for basalt inclusions and the Sleeper seal. Hold Q to equip it and preview the arc, release to throw, even from the pit rim or across a cavern. It sticks where it lands, then detonates. Most blast water flashes to steam, so it cracks ice rather than filling your tank.",
                    CHARGE_COST)}
                  {!save.sonar && shopRow("sonar", "Sonar Array", "New",
                    "Gold pings mark relics and hidden caverns through solid ice.",
                    SONAR_COST)}
                  {!save.pipeline && shopRow("pipeline", "Meltwater Pipeline", "New",
                    "Auto-sells your tank water at " + PIPELINE_RATE + " L/s as it fills and tops up your battery. Fewer trips, though a full tank sold in person still pays faster.",
                    PIPELINE_COST)}
                </div>
              )}
            </div>
            <div className="px-5 pb-5 pt-2">
              <button type="button" onClick={() => g?.closeToGame()}
                className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-black text-[var(--on-accent)] transition hover:brightness-110 active:scale-[0.98]">
                Back to the ice
              </button>
              {hud.inputMode === "gamepad" && (
                <p className="mt-2 text-center text-xs font-semibold text-[var(--dim)]">
                  Controller: D-pad moves, A selects, B backs out. Tabs and buy buttons included.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* journal */}
      {overlay === "journal" && save && hud && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[rgba(4,12,22,0.55)] p-4">
          <div className="frost-menu toast-in relative flex max-h-[92dvh] w-full max-w-xl flex-col rounded-2xl">
            <div className="px-5 pt-5">
              <div className="text-[11px] font-bold uppercase tracking-[0.22em] frost-label">Expedition journal</div>
              <h2 className="text-2xl font-black">{save.journal.length}/{journalEntries.length} entries</h2>
              <p className="tnum mt-1 text-sm text-[var(--dim)]">
                Caverns found {save.cavernsFound.length}/{CAVERNS.length} · {fmt(save.cellsMelted)} m³ melted ·{" "}
                {fmt(TOTAL_KM3 * (1 - hud.meltedPct))} km³ of ice remaining · {money(save.earned)} earned all-time
              </p>
              <div className="mt-3 flex gap-1" role="tablist" aria-label="Journal tabs">
                {([["entries", "Entries " + save.journal.length + "/" + journalEntries.length],
                   ["achievements", "Achievements " + save.achievements.length + "/" + ACHIEVEMENTS.length]] as const).map(([t, label]) => (
                  <button key={t} type="button" role="tab" aria-selected={journalTab === t} onClick={() => setJournalTab(t)}
                    className={"tnum flex-1 rounded-lg px-3 py-2 text-sm font-extrabold transition " +
                      (journalTab === t ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)] hover:frost-row")}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
              <div className="flex flex-col gap-2">
                {journalTab === "entries" && journalEntries.map((e) => {
                  const found = save.journal.includes(e.id);
                  return (
                    <div key={e.id} className={"frost-row rounded-xl px-3 py-2.5 " + (found ? "frost-btn" : "frost-row opacity-60")}>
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
                {journalTab === "achievements" && ACHIEVEMENTS.map((a) => {
                  const got = save.achievements.includes(a.id);
                  return (
                    <div key={a.id} className={"flex items-center gap-3 rounded-xl border px-3 py-2 " + (got ? "frost-row !border-[rgba(127,227,255,0.7)]" : "frost-row opacity-60")}>
                      <span aria-hidden className={"flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black " + (got ? "bg-[var(--accent)] text-[var(--on-accent)]" : "frost-row text-[var(--dim)]")}>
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

      {/* credits (frosted glass, BUILD R20; accent palette BUILD R21) */}
      {overlay === "credits" && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[rgba(4,12,22,0.55)] p-4">
          <div className="frost-menu toast-in relative flex max-h-[92dvh] w-full max-w-xl flex-col rounded-2xl">
            <div className="px-5 pt-5">
              <div className="text-[11px] font-bold uppercase tracking-[0.22em] frost-label">Credits</div>
              <h2 className="text-2xl font-black">Thaw Point</h2>
              <p className="mt-1 text-sm text-[var(--dim)]">
                A first-person incremental game: melt the continent with a hair dryer, sell the
                meltwater by the litre, wake the Sleeper. Built with Three.js and TypeScript.
                BUILD R31: station, yard, melters, caverns, entities, wildlife, all seven tool viewmodels, the cathedral Sleeper chamber and the segmented Sleeper itself are own Blender work; remaining sourced assets are CC0 (public domain). Full provenance is in SOURCES.md in the repo.
              </p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
              <div className="flex flex-col gap-2 text-sm">
                {[
                  ["Blender models (own work)", "All seven tool viewmodels, station module, terminal, tank, Drift Catcher Melters, crates, barrels, generator, cavern timber and entities, penguins, seal, skuas, whale, the 21 m segmented Sleeper and its cathedral chamber east of the melt square: modelled in Blender for BUILD R27-R31, stylized-clean PBR with painted procedural textures."],
                  ["Sky and textures (CC0)", "Belfast sunset HDRI and corrugated / painted / blue-metal / snow PBR sets from Poly Haven. Ice and rock PBR from ambientCG."],
                  ["Recorded sound (CC0)", "Wind, drips, steam, cracks, rumble, heartbeat, chime, UI clicks and coin from OpenGameArt. Snow footsteps by Corsica_S; generator hum by bart, also OpenGameArt."],
                  ["Type", "Barlow Condensed (SIL Open Font License 1.1), bundled locally."],
                  ["Everything else", "Ice mass, terrain, mountains, water, sky, weather, particles and economy are code. No CC BY or CC BY-NC material is used anywhere."],
                ].map(([title, body]) => (
                  <div key={title} className="frost-row rounded-xl px-3 py-2.5">
                    <div className="text-sm font-extrabold">{title}</div>
                    <p className="mt-0.5 text-xs leading-snug text-[var(--dim)]">{body}</p>
                  </div>
                ))}
                <p className="px-1 pt-1 text-xs leading-snug text-[var(--dim)]">
                  Source links: polyhaven.com · poly.pizza · ambientcg.com · opengameart.org.
                  Saves live in this browser; export one from Settings to keep it safe.
                </p>
              </div>
            </div>
            <div className="px-5 pb-5 pt-2">
              <button type="button" onClick={() => g?.backToMenu()}
                className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-black text-[var(--on-accent)] transition hover:brightness-110 active:scale-[0.98]">
                Back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* settings: volume / quality / fps / save tools */}
      {overlay === "settings" && save && hud && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[rgba(4,12,22,0.55)] p-4">
          <div className="frost-menu toast-in relative flex max-h-[92dvh] w-full max-w-xl flex-col rounded-2xl">
            <div className="px-5 pt-5">
              <div className="text-[11px] font-bold uppercase tracking-[0.22em] frost-label">Settings</div>
              <h2 className="text-2xl font-black">Display, controls, sound, save</h2>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
              <div className="flex flex-col gap-3">
                <div className="frost-row rounded-xl px-4 py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-sm font-bold text-[var(--dim)]">
                      Quality
                      <select aria-label="Graphics quality" value={save.quality}
                        onChange={(e) => g?.setQuality(e.target.value as SaveQuality)}
                        className="rounded-lg frost-btn px-2 py-1.5 text-sm font-bold text-[var(--text)]">
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-sm font-bold text-[var(--dim)]">
                      Volume
                      <input type="range" min={0} max={1} step={0.05} value={save.volume} aria-label="Sound volume"
                        onChange={(e) => g?.setVolume(Number(e.target.value))}
                        className="w-28 accent-[var(--accent)]" />
                      <span className="tnum">{Math.round(save.volume * 100)}%</span>
                    </label>
                    <button type="button" onClick={() => g?.toggleSound()} aria-label={save.sound ? "Mute sound" : "Unmute sound"}
                      className={"rounded-lg border px-3 py-1.5 text-sm font-bold " +
                        (save.sound
                          ? "border-[rgba(140,245,225,0.7)] bg-[rgba(8,74,64,0.62)] text-[#9ff7e6]"
                          : "border-[rgba(255,160,160,0.7)] bg-[rgba(90,20,20,0.62)] text-[#ffc4c4]")}>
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
                      className="rounded-lg frost-btn px-3 py-1.5 text-sm font-bold">
                      Test sound
                    </button>
                  </div>
                  {soundStatus && <p className="tnum mt-2 text-[11px] font-semibold text-[var(--melt)]" role="status">{soundStatus}</p>}
                  <p className="tnum mt-2 text-sm font-semibold text-[#cfe6f5]">
                    Performance: {Math.round(hud.fps)} fps · {hud.frameMs.toFixed(1)} ms/frame · measured at {hud.perfZone}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--dim)]">
                    Low turns off shadows and blowing snow. Medium is the laptop default.
                    Check the readout at spawn, while melting, in the deep pit and in a cavern.
                  </p>
                </div>

                <div className="frost-row rounded-xl px-4 py-3">
                  <div className="text-sm font-extrabold">Display</div>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <button type="button" aria-label="Toggle fullscreen"
                      onClick={() => g?.toggleFullscreen()}
                      className="rounded-lg frost-btn px-3 py-1.5 text-sm font-bold">
                      {isFullscreen ? "Exit fullscreen" : "Fullscreen"}
                    </button>
                    <label className="flex items-center gap-2 text-sm font-bold text-[var(--dim)]">
                      Resolution scale
                      <select aria-label="Resolution scale" value={save.settings.resolutionScale}
                        onChange={(e) => g?.updateSettings({ resolutionScale: Number(e.target.value) })}
                        className="rounded-lg frost-btn px-2 py-1.5 text-sm font-bold text-[var(--text)]">
                        <option value={0.5}>50%</option>
                        <option value={0.75}>75%</option>
                        <option value={1}>100%</option>
                        <option value={1.25}>125%</option>
                      </select>
                    </label>
                    <label className="flex items-center gap-2 text-sm font-bold text-[var(--dim)]">
                      Field of view
                      <input type="range" min={60} max={100} step={1} value={save.settings.fov}
                        aria-label="Field of view"
                        onChange={(e) => g?.updateSettings({ fov: Number(e.target.value) })}
                        className="w-28 accent-[var(--accent)]" />
                      <span className="tnum">{Math.round(save.settings.fov)}°</span>
                    </label>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--dim)]">
                    Lower resolution scale is the first lever if frame rate dips; it renders fewer pixels without changing quality effects.
                  </p>
                </div>

                <div className="frost-row rounded-xl px-4 py-3">
                  <div className="text-sm font-extrabold">Controls</div>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-2 text-sm font-bold text-[var(--dim)]">
                      Mouse sensitivity
                      <input type="range" min={0.3} max={2.5} step={0.05} value={save.settings.mouseSens}
                        aria-label="Mouse sensitivity"
                        onChange={(e) => g?.updateSettings({ mouseSens: Number(e.target.value) })}
                        className="w-24 accent-[var(--accent)]" />
                      <span className="tnum">{save.settings.mouseSens.toFixed(2)}x</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm font-bold text-[var(--dim)]">
                      Controller sensitivity
                      <input type="range" min={0.3} max={2.5} step={0.05} value={save.settings.padSens}
                        aria-label="Controller sensitivity"
                        onChange={(e) => g?.updateSettings({ padSens: Number(e.target.value) })}
                        className="w-24 accent-[var(--accent)]" />
                      <span className="tnum">{save.settings.padSens.toFixed(2)}x</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm font-bold text-[var(--dim)]">
                      <input type="checkbox" checked={save.settings.invertY}
                        aria-label="Invert look Y axis"
                        onChange={(e) => g?.updateSettings({ invertY: e.target.checked })}
                        className="h-4 w-4 accent-[var(--accent)]" />
                      Invert Y
                    </label>
                  </div>
                  <p className="mt-2 text-xs leading-snug text-[var(--dim)]">
                    Controller: {hud.padConnected ? "connected" : "not detected — press any button on a controller to connect"}.
                    Left stick walks, right stick looks, RT melts, LT sprints, A jumps, X interacts,
                    LB aims a charge, RB recalls, Y journal, Start pauses. Menus: D-pad + A, B backs out.
                  </p>
                  <div className="mt-2.5 flex flex-col gap-1">
                    {BIND_ACTIONS.map(({ id, label }) => (
                      <div key={id} className="flex items-center justify-between gap-3 text-[13px]">
                        <span className="text-[var(--dim)]">{label}</span>
                        <button type="button"
                          aria-label={"Rebind " + label + ", currently " + keyLabel(save.settings.bindings[id])}
                          onClick={() => setBindingAction(id)}
                          className={"tnum min-w-[92px] rounded-lg px-3 py-1.5 text-sm font-extrabold " +
                            (bindingAction === id
                              ? "bg-[var(--warn)] text-white"
                              : "frost-btn")}>
                          {bindingAction === id ? "Press a key…" : keyLabel(save.settings.bindings[id])}
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" aria-label="Reset key bindings"
                      onClick={() => { setBindingAction(null); g?.resetBindings(); }}
                      className="rounded-lg frost-btn px-3 py-1.5 text-sm font-bold">
                      Reset bindings
                    </button>
                    <span className="self-center text-xs text-[var(--dim)]">
                      Click a binding, then press the new key (Esc cancels, conflicts swap).
                    </span>
                  </div>
                </div>

                <div className="frost-row rounded-xl px-4 py-3">
                  <div className="text-sm font-extrabold">Accessibility</div>
                  <div className="mt-2 flex flex-wrap items-center gap-4">
                    <label className="flex items-center gap-2 text-sm font-bold text-[var(--dim)]">
                      <input type="checkbox" checked={save.settings.subtitles}
                        aria-label="Subtitles for lore and audio cues"
                        onChange={(e) => g?.updateSettings({ subtitles: e.target.checked })}
                        className="h-4 w-4 accent-[var(--accent)]" />
                      Subtitles (lore + audio cues)
                    </label>
                    <label className="flex items-center gap-2 text-sm font-bold text-[var(--dim)]">
                      <input type="checkbox" checked={save.settings.colourblindMarkers}
                        aria-label="Colourblind-safe objective markers"
                        onChange={(e) => g?.updateSettings({ colourblindMarkers: e.target.checked })}
                        className="h-4 w-4 accent-[var(--accent)]" />
                      Colourblind-safe markers (blue X, white outline, ◆ objective)
                    </label>
                    <button type="button" aria-label="Replay guided onboarding"
                      onClick={() => g?.replayOnboarding()}
                      className="rounded-lg frost-btn px-3 py-1.5 text-sm font-bold">
                      Replay first-minute guide
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--dim)]">
                    Steam: {steam.connected
                      ? "connected — achievements and cloud save active."
                      : "browser build — achievements and cloud save activate in the Steam wrapper (see STEAM.md)."}
                  </p>
                </div>

                <div className="frost-row rounded-xl px-4 py-3">
                  <div className="text-sm font-extrabold">Save data</div>
                  <p className="tnum mt-0.5 text-xs text-[var(--dim)]">
                    Expedition {save.expedition + 1} · {fmt(save.cellsMelted)} m³ melted · {money(save.funding)} funding ·
                    journal {save.journal.length}/{journalEntries.length} · achievements {save.achievements.length}/{ACHIEVEMENTS.length}.
                    The save lives in this browser; export a copy before clearing site data.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" aria-label="Download save file"
                      onClick={() => {
                        const text = gameRef.current?.exportSave() ?? "";
                        const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
                        const a = document.createElement("a");
                        a.href = url; a.download = "thaw-point-save.json"; a.click();
                        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
                        setSaveStatus("Save downloaded as thaw-point-save.json (" + Math.round(text.length / 1024) + " KB).");
                      }}
                      className="rounded-lg bg-[var(--accent)] px-3 py-2 text-sm font-black text-[var(--on-accent)] transition hover:brightness-110 active:scale-95">
                      Export save (download)
                    </button>
                    <button type="button" aria-label="Copy save to clipboard"
                      onClick={() => {
                        const text = gameRef.current?.exportSave() ?? "";
                        void navigator.clipboard?.writeText(text)
                          .then(() => setSaveStatus("Save copied to clipboard (" + Math.round(text.length / 1024) + " KB). Paste it somewhere safe."))
                          .catch(() => setSaveStatus("Clipboard blocked here. Use Export save (download) instead."));
                      }}
                      className="rounded-lg frost-btn px-3 py-2 text-sm font-bold">
                      Copy save
                    </button>
                    <label className="cursor-pointer rounded-lg frost-btn px-3 py-2 text-sm font-bold">
                      Import from file
                      <input type="file" accept="application/json,.json" aria-label="Import save file" className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          void file.text().then((text) => {
                            const res = gameRef.current?.importSave(text);
                            setSaveStatus(res?.ok ? "Save imported from " + file.name + "." : "Import failed: " + (res?.error ?? "unknown error"));
                          });
                          e.target.value = "";
                        }} />
                    </label>
                  </div>
                  <label className="mt-3 block text-xs font-bold text-[var(--dim)]">
                    Or paste an exported save
                    <textarea value={importText} onChange={(e) => setImportText(e.target.value)}
                      aria-label="Paste exported save JSON" rows={3} spellCheck={false}
                      placeholder='{"game":"melt-antarctica", …}'
                      className="mt-1 w-full rounded-lg frost-btn px-3 py-2 font-mono text-[11px] text-[var(--text)]" />
                  </label>
                  <button type="button" aria-label="Import pasted save"
                    onClick={() => {
                      if (!importText.trim()) { setSaveStatus("Paste an exported save first, or import from a file."); return; }
                      const res = gameRef.current?.importSave(importText);
                      setSaveStatus(res?.ok ? "Save imported. The ice, funding and journal now match the pasted save." : "Import failed: " + (res?.error ?? "unknown error"));
                      if (res?.ok) setImportText("");
                    }}
                    className="mt-2 rounded-lg border border-[var(--accent)] px-3 py-2 text-sm font-black text-[var(--accent)] transition hover:brightness-110 active:scale-95">
                    Import pasted save
                  </button>
                  {saveStatus && <p className="mt-2 text-xs font-semibold text-[var(--melt)]" role="status">{saveStatus}</p>}
                  <div className="mt-3 border-t border-[var(--border)] pt-3">
                    {confirmReset ? (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => setConfirmReset(false)}
                          className="flex-1 rounded-xl border border-[var(--border)] px-4 py-2.5 font-bold">Keep melting</button>
                        <button type="button" onClick={() => { setConfirmReset(false); g?.hardReset(); }}
                          className="flex-1 rounded-xl bg-[#b03a3a] px-4 py-2.5 font-black text-white">Reset everything</button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => setConfirmReset(true)}
                        className="w-full rounded-xl border border-[#7a2e2e] px-4 py-2.5 text-sm font-bold text-[#ff9a9a] hover:bg-[#3a1616]">
                        Reset expedition (asks first)
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className="px-5 pb-5 pt-2">
              <button type="button" onClick={() => g?.backToMenu()}
                className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-black text-[var(--on-accent)] transition hover:brightness-110 active:scale-[0.98]">
                Back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ending */}
      {overlay === "ending" && save && hud && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[rgba(4,12,22,0.6)] p-4">
          <div className="frost-menu toast-in relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-2xl p-6">
            <div className="text-[11px] font-bold uppercase tracking-[0.22em] frost-label">Bedrock chamber · expedition {save.expedition + 1} complete</div>
            <h2 className="mt-1 text-3xl font-black">The Sleeper wakes</h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--dim)]">
              The circling slows. A vast, gentle eye opens in the dark, regarding you, your hair dryer,
              and the warm caverns it dreamed into the ice over a million years. It does not seem angry.
              It seems relieved. Somewhere above, the meltwater you sold sparkles in the polar light.
            </p>
            <div className="tnum mt-4 grid grid-cols-3 gap-2 text-center">
              {[
                [Math.floor(save.playSec / 3600) + "h " + String(Math.floor((save.playSec % 3600) / 60)).padStart(2, "0") + "m", "Time"],
                [depthMeters(Math.max(0, save.deepestY)).toLocaleString() + " m", "Deepest"],
                [(hud.meltedPct * 100).toFixed(1) + "%", "Melted"],
                [save.journal.filter((j) => j.startsWith("f")).length + "/" + FINDS.length, "Relics"],
                [save.cavernsFound.length + "/" + CAVERNS.length, "Caverns"],
                [save.journal.length + "/" + journalEntries.length, "Journal"],
                [money(save.earned), "Earned"],
                [money(save.funding), "Funding"],
                [String(save.chargesUsed), "Charges used"],
              ].map(([v, label]) => (
                <div key={label} className="rounded-xl frost-row px-2 py-2.5">
                  <div className="text-lg font-black">{v}</div>
                  <div className="text-[11px] font-bold uppercase text-[var(--dim)]">{label}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-[var(--accent)] bg-[rgba(127,227,255,0.08)] px-4 py-3">
              <div className="text-sm font-black text-[var(--accent)]">
                New expedition payoff: all sales x{prestigeMultFor(save.expedition + 1).toFixed(2)}
              </div>
              <p className="mt-1 text-xs leading-snug text-[var(--dim)]">
                The ice refreezes and tools, tank, battery and Drift Catchers reset, but your journal
                and achievements stay. Every sale pays +25% more than this expedition
                (x{prestigeMultFor(save.expedition).toFixed(2)} now), and you start with 2 thermal charges.
              </p>
            </div>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={() => g?.newExpedition()}
                className="w-full rounded-xl bg-[var(--accent)] px-4 py-3 font-black text-[var(--on-accent)] transition hover:brightness-110 active:scale-[0.98]">
                Start new expedition (sales x{prestigeMultFor(save.expedition + 1).toFixed(2)})
              </button>
              <button type="button" onClick={() => g?.keepMelting()}
                className="w-full rounded-xl border border-[var(--accent)] px-4 py-3 font-black text-[var(--accent)]">
                Keep melting this continent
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
      <svg {...common}><path d="M10 16h28l8 4v14l-8 4H22l-2 14h-9l1-14h-2z" fill="#3d6e8f"/><rect x="42" y="21" width="14" height="12" rx="2" fill="#9fb2c4"/><rect x="14" y="20" width="16" height="8" rx="2" fill="#26282c"/><circle cx="52" cy="27" r="3" fill="#ff8a2a"/></svg>
    );
    case 2: return ( // lamp rig
      <svg {...common}><path d="M32 8l10 16H22z" fill="#d94f14"/><path d="M12 20l9 14H3zM52 20l9 14H43z" fill="#d94f14" opacity="0.75"/><circle cx="32" cy="21" r="4" fill="#fff1e0"/><circle cx="12" cy="31" r="3" fill="#fff1e0"/><circle cx="52" cy="31" r="3" fill="#fff1e0"/><path d="M32 24v14M14 34l10 8M50 34L40 42" stroke="#4a5560" strokeWidth="4"/><rect x="24" y="42" width="16" height="14" rx="3" fill="#2c343c"/><circle cx="32" cy="49" r="4" fill="#2dd4bf"/></svg>
    );
    case 3: return ( // geothermal tap
      <svg {...common}><rect x="12" y="18" width="34" height="24" rx="10" fill="#5a4a3c"/><path d="M20 18v24M32 18v24M44 18v24" stroke="#b87333" strokeWidth="3"/><path d="M46 26h10l-3 8h-7z" fill="#a85f38"/><circle cx="24" cy="12" r="7" fill="#f2ead8" stroke="#b87333" strokeWidth="3"/><path d="M24 12l4-4" stroke="#c22e1c" strokeWidth="2.5" strokeLinecap="round"/><path d="M24 42l-3 12h9l-2-12" fill="#7a5230"/></svg>
    );
    case 4: return ( // volcano vent
      <svg {...common}><path d="M14 14l16-6 18 8 4 18-10 12H24L12 34z" fill="#35302e"/><path d="M20 20l10 8-6 8M38 16l-4 12 10 6" stroke="#ff4d00" strokeWidth="3.5" strokeLinecap="round"/><path d="M48 26h10l-4 10h-8z" fill="#17141c"/><circle cx="54" cy="31" r="3.5" fill="#ff4d00"/><path d="M26 46l-3 10h9l-2-10" fill="#35302e"/></svg>
    );
    case 5: return ( // orbital mirrors
      <svg {...common}><path d="M18 24h26l10 6-10 6H24l-2 14h-8l1-14h3z" fill="#e8edf2"/><path d="M8 12l16 6-4 6L6 18zM56 8l-14 8 4 6 14-6z" fill="#123a6e"/><circle cx="50" cy="30" r="4" fill="#eaf7ff"/><ellipse cx="50" cy="30" rx="10" ry="5" stroke="#38e0d3" strokeWidth="2.5"/><rect x="24" y="27" width="14" height="7" rx="2" fill="#38b6d3"/></svg>
    );
    default: return ( // captured star
      <svg {...common}><rect x="14" y="16" width="32" height="30" rx="8" fill="#cfe9ff" opacity="0.35"/><path d="M30 22l3.5 6.5L40 31l-6.5 2.5L30 40l-3.5-6.5L20 31l6.5-2.5z" fill="#bfefff"/><ellipse cx="30" cy="31" rx="20" ry="8" stroke="#7fb6cc" strokeWidth="3" transform="rotate(-18 30 31)"/><rect x="10" y="24" width="7" height="14" rx="2" fill="#3a3f4a"/><rect x="43" y="24" width="7" height="14" rx="2" fill="#3a3f4a"/><path d="M50 28h8l-3 7h-5z" fill="#7fb6cc"/><path d="M26 46l-3 10h9l-2-10" fill="#3a3f4a"/></svg>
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
        className="frost absolute bottom-36 left-4 z-30 h-28 w-28 rounded-full"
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
        className="frost absolute bottom-36 right-4 z-30 h-28 w-36 rounded-2xl"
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
          className="rounded-full bg-[var(--accent)] px-6 py-3.5 font-black text-[var(--on-accent)] active:brightness-125"
          onTouchStart={(e) => { e.preventDefault(); game()?.setTouchMelt(true); }}
          onTouchEnd={() => game()?.setTouchMelt(false)}>
          MELT
        </button>
        <button type="button" aria-label="Jump"
          className="frost-btn rounded-full px-5 py-3.5 font-black"
          onTouchStart={(e) => { e.preventDefault(); game()?.touchJump(); }}>
          JUMP
        </button>
        <button type="button" aria-label="Interact"
          className="frost-btn rounded-full px-5 py-3.5 font-black"
          onTouchStart={(e) => { e.preventDefault(); game()?.touchInteract(); }}>
          USE
        </button>
        <button type="button" aria-label="Hold to aim thermal charge, release to throw"
          className="rounded-full bg-[var(--warn)]/90 px-5 py-3.5 font-black text-white backdrop-blur-sm active:brightness-125"
          onTouchStart={(e) => { e.preventDefault(); game()?.beginChargeAim(); }}
          onTouchEnd={(e) => { e.preventDefault(); game()?.throwCharge(); }}
          onTouchCancel={() => game()?.cancelChargeAim()}>
          CHARGE
        </button>
      </div>
    </>
  );
}

// ---------- godmode (?god=1): help panel + cavern map ----------
// Hidden inspection tools only; the engine keeps the normal save
// untouched for the whole god session.
function GodPanel({ hud, game }: { hud: Hud; game: () => Game | null }) {
  const btn = "frost-btn rounded-md px-2 py-1 text-[11px] font-extrabold transition active:scale-95";
  return (
    <div className="frost-menu absolute right-4 top-4 z-30 w-[272px] max-w-[calc(100vw-2rem)] rounded-2xl px-3.5 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-black tracking-wider text-[var(--accent)]">GODMODE</span>
        <span className="tnum text-[11px] font-bold text-[#9fc6dd]">
          x {hud.godX.toFixed(1)} · y {hud.godY.toFixed(1)} · z {hud.godZ.toFixed(1)}
        </span>
      </div>
      <div className="tnum mt-0.5 text-[11px] font-semibold text-[#cfe6f5]">
        {hud.godFly ? "Fly / no-clip ON" : "Walk physics"} · {hud.layerName} · {hud.depthM.toLocaleString()} m · save untouched
      </div>
      {hud.godHelpOpen && (
        <div className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] leading-snug text-[#b9d6e8]">
          <span><b className="text-white">WASD</b> fly / walk</span>
          <span><b className="text-white">Space / C</b> up / down</span>
          <span><b className="text-white">Shift</b> fast</span>
          <span><b className="text-white">V</b> fly on/off</span>
          <span><b className="text-white">1-8</b> caverns</span>
          <span><b className="text-white">9</b> Sleeper approach</span>
          <span><b className="text-white">0</b> surface</span>
          <span><b className="text-white">M</b> cavern map</span>
          <span><b className="text-white">T / Shift+T</b> tool cycle</span>
          <span><b className="text-white">H</b> help on/off</span>
          <span><b className="text-white">Hold click / F</b> melt</span>
          <span><b className="text-white">E / Q / R / J</b> as normal</span>
          <span><b className="text-white">B</b> blizzard</span>
          <span><b className="text-white">N</b> aurora night</span>
          <span><b className="text-white">K</b> iceberg calving</span>
        </div>
      )}
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button type="button" className={btn} aria-label="Toggle cavern map (M)"
          onClick={() => game()?.toggleGodMap()}>{hud.godMapOpen ? "Hide map" : "Cavern map"}</button>
        <button type="button" className={btn} aria-label="Toggle fly no-clip (V)"
          onClick={() => game()?.toggleGodFly()}>{hud.godFly ? "Walk" : "Fly"}</button>
        <button type="button" className={btn} aria-label="Toggle godmode help (H)"
          onClick={() => game()?.toggleGodHelp()}>Help</button>
        <button type="button" className={btn} aria-label="Teleport to surface (0)"
          onClick={() => game()?.godTeleport(0)}>Surface</button>
        <button type="button" className={btn} aria-label="Teleport to Sleeper approach (9)"
          onClick={() => game()?.godTeleport(9)}>Sleeper</button>
        <button type="button" className={btn} aria-label="Trigger blizzard event (B)"
          onClick={() => game()?.triggerEvent("blizzard")}>Blizzard</button>
        <button type="button" className={btn} aria-label="Trigger aurora event (N)"
          onClick={() => game()?.triggerEvent("aurora")}>Aurora</button>
        <button type="button" className={btn} aria-label="Trigger iceberg calving (K)"
          onClick={() => game()?.triggerCalvingEvent()}>Calving</button>
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-[#9fc6dd]">Caverns</span>
        {CAVERNS.map((c, i) => (
          <button key={c.id} type="button" className={btn}
            aria-label={"Teleport to cavern " + (i + 1)}
            onClick={() => game()?.godTeleport(i + 1)}>{i + 1}</button>
        ))}
      </div>
    </div>
  );
}

function GodMap({ hud }: { hud: Hud }) {
  // BUILD R31: both views span past the melt square to the Sleeper
  // cathedral (x to 60, z -17..18), so the chamber draws at scale
  const ex = (x: number) => 88 + ((x - OX) / 62) * 430;
  const ey = (y: number) => 30 + ((1 - y) / (NY + 1)) * 438;
  const px = (x: number) => 28 + ((x - OX) / 62) * 244;
  const pz = (z: number) => 28 + ((z + 19) / 38) * 244;
  const cavernCentres = CAVERNS.map((c) => cellCenter(c.cx, c.cy, c.cz));
  const fwdX = -Math.sin(hud.godYaw), fwdZ = -Math.cos(hud.godYaw);
  const playerPx = px(hud.godX), playerPz = pz(hud.godZ);
  return (
    <div className="frost-menu pointer-events-none absolute left-1/2 top-1/2 z-30 max-h-[88dvh] w-[min(880px,95vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-black tracking-wide">Cavern map</h2>
        <span className="tnum text-xs font-bold text-[#9fc6dd]">
          Godmode · M to close · 1-8 teleport · pale dots = real voids and melted tunnels
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-4">
        <svg viewBox="0 0 560 500" className="min-w-[320px] flex-1" role="img"
          aria-label="Side elevation of the ice block showing layers, caverns, relics, keys and the Sleeper chamber">
          {LAYERS.map((l) => (
            <g key={l.name}>
              <rect x={88} y={ey(-l.from)} width={(NX / 62) * 430} height={Math.max(2, ey(-(l.to + 1)) - ey(-l.from))}
                fill={l.tint} opacity={0.13} />
              <text x={84} y={ey(-l.from) + 13} textAnchor="end" fontSize={10.5} fontWeight={700} fill="#9fc6dd">
                {l.name}
              </text>
            </g>
          ))}
          <rect x={88} y={ey(1)} width={(NX / 62) * 430} height={ey(-NY) - ey(1)} fill="none" stroke="#38b6d3" strokeOpacity={0.55} />
          <text x={92} y={ey(1) - 6} fontSize={11} fontWeight={800} fill="#dff2fd">Surface · melt zone</text>
          {/* implied network spine between caverns */}
          <polyline fill="none" stroke="#38e0d3" strokeWidth={1.6} strokeDasharray="5 5" opacity={0.65}
            points={cavernCentres.map((c) => ex(c.x) + "," + ey(c.y)).join(" ")} />
          {/* BUILD R26 branch tunnels: chamber -> turn -> alcove */}
          {BRANCH_GEOMETRY.map((g) => (
            <g key={g.cav.id}>
              <polyline fill="none" stroke="#ffb020" strokeWidth={2.4} opacity={0.85}
                points={[g.start, g.corner, g.alcove]
                  .map((p) => ex(p.x) + "," + ey(g.centreY)).join(" ")} />
              <circle cx={ex(g.alcove.x)} cy={ey(g.centreY)} r={4.5}
                fill="#ffb020" stroke="#ffffff" strokeWidth={1.2}>
                <title>{g.branch.name} alcove: {g.branch.payoff.name}</title>
              </circle>
            </g>
          ))}
          {hud.godTunnelPoints.map(([x, y], i) => (
            <circle key={i} cx={ex(x)} cy={ey(y)} r={2.1} fill="#a8d8f2" opacity={0.5} />
          ))}
          {CAVERNS.map((c, i) => {
            const ctr = cavernCentres[i] as { x: number; y: number; z: number };
            const sleeper = i === CAVERNS.length - 1;
            return (
              <g key={c.id}>
                <ellipse cx={ex(ctr.x)} cy={ey(ctr.y)} rx={(c.rx / 62) * 430} ry={(c.ry / (NY + 1)) * 438}
                  fill={sleeper ? "rgba(232,93,31,0.18)" : "rgba(56,224,211,0.14)"}
                  stroke={sleeper ? "#ff9a5c" : "#38e0d3"} strokeWidth={sleeper ? 2.6 : 1.6} />
                <text x={ex(ctr.x)} y={ey(ctr.y) + 4} textAnchor="middle" fontSize={13} fontWeight={900}
                  fill={sleeper ? "#ff9a5c" : "#dff2fd"}>{sleeper ? "SLEEPER" : i + 1}</text>
                {c.key && (
                  <g>
                    <circle cx={ex(ctr.x) + 26} cy={ey(ctr.y) - 12} r={8} fill="#e85d1f" />
                    <text x={ex(ctr.x) + 26} y={ey(ctr.y) - 8} textAnchor="middle" fontSize={10} fontWeight={900} fill="#ffffff">K</text>
                  </g>
                )}
                {c.cache && (
                  <g>
                    <rect x={ex(ctr.x) + 18} y={ey(ctr.y) + 6} width={15} height={15} fill="#2dd4bf" />
                    <text x={ex(ctr.x) + 25.5} y={ey(ctr.y) + 17.5} textAnchor="middle" fontSize={10} fontWeight={900} fill="#04222e">$</text>
                  </g>
                )}
              </g>
            );
          })}
          {FINDS.map((f) => {
            const c = cellCenter(f.x, f.y, f.z);
            const cx = ex(c.x), cy = ey(c.y);
            return (
              <polygon key={f.id} fill="#bfefff" stroke="#2e7ea6" strokeWidth={0.8}
                points={cx + "," + (cy - 6) + " " + (cx + 5) + "," + cy + " " + cx + "," + (cy + 6) + " " + (cx - 5) + "," + cy}>
                <title>{f.name}</title>
              </polygon>
            );
          })}
          {/* BUILD R30 cathedral + gate tunnel, east of the square */}
          <ellipse cx={ex(SLEEPER_CHAMBER.cx)} cy={ey(-29.5)}
            rx={(SLEEPER_CHAMBER.rx / 62) * 430} ry={104}
            fill="rgba(232,93,31,0.10)" stroke="#ff9a5c" strokeWidth={2.2} />
          <line x1={ex(9.5)} x2={ex(23)} y1={ey(-39.9)} y2={ey(-39.9)}
            stroke="#ffb020" strokeWidth={3} opacity={0.9} />
          <text x={ex(SLEEPER_CHAMBER.cx)} y={ey(-29.5) + 4} textAnchor="middle"
            fontSize={13} fontWeight={900} fill="#ff9a5c">CATHEDRAL</text>
          <line x1={88} x2={518} y1={ey(hud.godY)} y2={ey(hud.godY)} stroke="#ff5a4e" strokeDasharray="3 4" opacity={0.8} />
          <circle cx={ex(hud.godX)} cy={ey(hud.godY)} r={6} fill="#ff5a4e" stroke="#ffffff" strokeWidth={2} />
          <text x={ex(hud.godX) + 10} y={ey(hud.godY) + 4} fontSize={11} fontWeight={900} fill="#ffffff">YOU</text>
        </svg>
        <div className="w-[300px] max-w-full">
          <svg viewBox="0 0 300 300" className="w-full" role="img"
            aria-label="Plan view of the melt zone showing cavern footprints, relics and player heading">
            <rect x={28} y={pz(OZ)} width={(NX / 62) * 244} height={(NZ / 38) * 244} fill="rgba(56,182,211,0.07)" stroke="#38b6d3" strokeOpacity={0.55} />
            <text x={28} y={20} fontSize={11} fontWeight={800} fill="#dff2fd">Plan · north up</text>
            {hud.godTunnelPoints.map(([x, , z], i) => (
              <circle key={i} cx={px(x)} cy={pz(z)} r={1.9} fill="#a8d8f2" opacity={0.4} />
            ))}
            {BRANCH_GEOMETRY.map((g) => (
              <g key={g.cav.id}>
                <polyline fill="none" stroke="#ffb020" strokeWidth={2.2} opacity={0.9}
                  points={[g.start, g.corner, g.alcove]
                    .map((p) => px(p.x) + "," + pz(p.z)).join(" ")} />
                <circle cx={px(g.alcove.x)} cy={pz(g.alcove.z)} r={4}
                  fill="#ffb020" stroke="#ffffff" strokeWidth={1.1}>
                  <title>{g.branch.name} alcove: {g.branch.payoff.name}</title>
                </circle>
              </g>
            ))}
            {CAVERNS.map((c, i) => {
              const ctr = cavernCentres[i] as { x: number; y: number; z: number };
              const sleeper = i === CAVERNS.length - 1;
              return (
                <g key={c.id}>
                  <ellipse cx={px(ctr.x)} cy={pz(ctr.z)} rx={(c.rx / 62) * 244} ry={(c.rz / 38) * 244}
                    fill="none" stroke={sleeper ? "#ff9a5c" : "#38e0d3"} strokeWidth={sleeper ? 2.4 : 1.4} />
                  <text x={px(ctr.x)} y={pz(ctr.z) + 4} textAnchor="middle" fontSize={11} fontWeight={900}
                    fill={sleeper ? "#ff9a5c" : "#dff2fd"}>{i + 1}</text>
                </g>
              );
            })}
            <ellipse cx={px(SLEEPER_CHAMBER.cx)} cy={pz(SLEEPER_CHAMBER.cz)}
              rx={(SLEEPER_CHAMBER.rx / 62) * 244} ry={(SLEEPER_CHAMBER.rz / 38) * 244}
              fill="rgba(232,93,31,0.08)" stroke="#ff9a5c" strokeWidth={2} />
            {FINDS.map((f) => {
              const c = cellCenter(f.x, f.y, f.z);
              return <circle key={f.id} cx={px(c.x)} cy={pz(c.z)} r={3.2} fill="#bfefff" stroke="#2e7ea6" strokeWidth={0.7} />;
            })}
            <polygon fill="#ff5a4e" stroke="#ffffff" strokeWidth={1.6}
              points={
                (playerPx + fwdX * 13) + "," + (playerPz + fwdZ * 13) + " " +
                (playerPx - fwdZ * 6 - fwdX * 6) + "," + (playerPz + fwdX * 6 - fwdZ * 6) + " " +
                (playerPx + fwdZ * 6 - fwdX * 6) + "," + (playerPz - fwdX * 6 - fwdZ * 6)} />
          </svg>
          <ul className="mt-1 space-y-0.5 text-[12px] leading-snug text-[#cfe6f5]">
            {CAVERNS.map((c, i) => {
              const layer = LAYERS.find((l) => c.cy >= l.from && c.cy <= l.to);
              const depth = Math.round(((c.cy + 1) / NY) * 2160);
              return (
                <li key={c.id} className="tnum">
                  <b className={i === CAVERNS.length - 1 ? "text-[var(--accent)]" : "text-white"}>
                    {i + 1}{i === CAVERNS.length - 1 ? " Sleeper chamber" : ""}
                  </b>
                  {" · "}{layer?.name ?? ""} · {depth.toLocaleString()} m
                  {c.key ? " · brass key" : ""}{c.cache ? " · cache" : ""}
                  {" · "}{BRANCH_GEOMETRY[i]?.branch.name ?? ""} branch
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-[12px] leading-snug text-[#9fc6dd]">
            Ice diamonds: {FINDS.length} relics. K: brass keys for the locked crate.
            $: supply caches. Dashed line: cavern network spine, shallow to deep.
            Amber lines: R26 branch tunnels to their payoff alcoves.
          </p>
        </div>
      </div>
    </div>
  );
}
