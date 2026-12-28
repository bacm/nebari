import { type PointerEvent, type SyntheticEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ANGLES, follow, limit, type Placement, type Point, SCALES, UNMOVED } from "~/lib/compare";
import { choice, secondaryButton, textLink } from "./ui";

const MODES = ["slider", "side", "overlay"] as const;
type Mode = (typeof MODES)[number];

/** One step of an arrow key, as a part of the picture. */
const STEP = 0.01;

type Side = { src: string; date: string };

/** Two photos of a tree: discovered with a slider, side by side, or one over the other. */
export function CompareStage({ before, after }: { before: Side; after: Side }) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>("slider");
  const [amount, setAmount] = useState(50);
  const [adjusting, setAdjusting] = useState(false);
  const [placement, setPlacement] = useState(UNMOVED);
  const [ratios, setRatios] = useState<{ before?: number; after?: number }>({});
  const fingers = useRef(new Map<number, Point>());

  const place = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return { box, point: { x: event.clientX - box.left, y: event.clientY - box.top } };
  };

  function press(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const { box, point } = place(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    // A third finger would make the photo jump.
    if (fingers.current.size < 2) fingers.current.set(event.pointerId, point);
    if (!adjusting && mode === "slider") setAmount(Math.round((point.x / box.width) * 100));
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!fingers.current.has(event.pointerId)) return;
    const { box, point } = place(event);
    const from = [...fingers.current.values()];
    fingers.current.set(event.pointerId, point);
    const to = [...fingers.current.values()];
    if (adjusting) setPlacement((current) => follow(current, from, to, box));
    else if (mode === "slider") {
      setAmount(Math.min(100, Math.max(0, Math.round((point.x / box.width) * 100))));
    }
  }

  const release = (event: PointerEvent) => fingers.current.delete(event.pointerId);
  const change = (changes: Partial<Placement>) => setPlacement((current) => limit({ ...current, ...changes }));

  /** Called when the photo is loaded, which can be before the page is ready. */
  const shape = (name: "before" | "after") => {
    const read = (image: HTMLImageElement | null) => {
      if (!image?.naturalWidth) return;
      const ratio = image.naturalWidth / image.naturalHeight;
      setRatios((current) => (current[name] === ratio ? current : { ...current, [name]: ratio }));
    };
    return { ref: read, onLoad: (event: SyntheticEvent<HTMLImageElement>) => read(event.currentTarget) };
  };
  // The older photo covers the picture, and what is beyond the edges can be brought back into sight.
  const wider = ratios.before && ratios.after ? ratios.before / ratios.after : 1;
  const [width, height] = [Math.max(1, wider), Math.max(1, 1 / wider)];

  const overlaid = adjusting || mode === "overlay";
  const opacity = adjusting ? 0.5 : amount / 100;
  const moved = placement !== UNMOVED;

  return (
    <div className="max-w-2xl">
      {!adjusting && (
        <fieldset className="mb-4 flex flex-wrap gap-2">
          <legend className="sr-only">{t("compare.mode.label")}</legend>
          {MODES.map((value) => (
            <label key={value} className={choice}>
              <input
                type="radio"
                name="mode"
                checked={mode === value}
                onChange={() => setMode(value)}
                className="sr-only"
              />
              {t(`compare.mode.${value}`)}
            </label>
          ))}
        </fieldset>
      )}

      {mode === "side" ? (
        <div className="grid grid-cols-2 items-end gap-2">
          {[before, after].map(({ src, date }, index) => (
            <figure key={index}>
              <img src={src} alt={t(index === 0 ? "compare.before" : "compare.after")} className="w-full rounded" />
              <figcaption className="mt-1.5 text-sm">{date}</figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <>
          <div
            onPointerDown={press}
            onPointerMove={move}
            onPointerUp={release}
            onPointerCancel={release}
            // Arrow keys do what one finger does.
            {...(adjusting && {
              tabIndex: 0,
              role: "group",
              "aria-label": t("compare.adjustKeys"),
              onKeyDown: (event: React.KeyboardEvent) => {
                const [x, y] =
                  { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key] ?? [];
                if (x === undefined || y === undefined) return;
                event.preventDefault();
                change({ x: placement.x + x * STEP, y: placement.y + y * STEP });
              },
            })}
            className={`relative mx-auto w-fit overflow-hidden rounded bg-surface select-none ${
              adjusting ? "touch-none cursor-move" : "touch-pan-y"
            }`}
          >
            {/* The latest photo gives its shape to the picture: the older one is placed over it. */}
            <img
              {...shape("after")}
              src={after.src}
              alt={t("compare.after")}
              draggable={false}
              className="block max-h-[62svh] max-w-full"
            />
            <div
              className="absolute inset-0"
              style={overlaid ? { opacity } : { clipPath: `inset(0 ${100 - amount}% 0 0)` }}
            >
              <div
                className="relative size-full"
                style={{
                  transform: `translate(${placement.x * 100}%, ${placement.y * 100}%) rotate(${placement.angle}deg) scale(${placement.scale})`,
                }}
              >
                <img
                  {...shape("before")}
                  src={before.src}
                  alt={t("compare.before")}
                  draggable={false}
                  className="absolute max-w-none object-cover"
                  style={{
                    width: `${width * 100}%`,
                    height: `${height * 100}%`,
                    left: `${(1 - width) * 50}%`,
                    top: `${(1 - height) * 50}%`,
                  }}
                />
              </div>
            </div>
            {!overlaid && (
              <div aria-hidden="true" className="absolute inset-y-0 -ml-px w-0.5 bg-white" style={{ left: `${amount}%` }}>
                <span className="absolute top-1/2 left-1/2 flex size-11 -translate-1/2 items-center justify-center rounded-full bg-white text-[#1b1b19] shadow-md">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-6">
                    <path d="M9 7l-5 5 5 5M15 7l5 5-5 5" />
                  </svg>
                </span>
              </div>
            )}
          </div>

          {adjusting ? (
            <div className="mt-3">
              <p className="text-muted">{t("compare.adjustHint")}</p>
              <Range
                label={t("compare.size")}
                {...SCALES}
                step={0.01}
                value={placement.scale}
                onChange={(scale) => change({ scale })}
              />
              <Range
                label={t("compare.angle")}
                {...ANGLES}
                step={0.5}
                value={placement.angle}
                onChange={(angle) => change({ angle })}
              />
              <div className="mt-2 flex items-center gap-6">
                <button type="button" onClick={() => setAdjusting(false)} className={secondaryButton}>
                  {t("compare.done")}
                </button>
                {moved && (
                  <button type="button" onClick={() => setPlacement(UNMOVED)} className={textLink}>
                    {t("compare.reset")}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <Range
                label={t(mode === "slider" ? "compare.position" : "compare.opacity")}
                hidden={mode === "slider"}
                min={0}
                max={100}
                step={1}
                value={amount}
                onChange={setAmount}
              />
              <button type="button" onClick={() => setAdjusting(true)} className={textLink}>
                {t("compare.adjust")}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}

function Range({
  label,
  hidden = false,
  onChange,
  ...input
}: {
  label: string;
  /** The picture itself says it: the label is for screen readers. */
  hidden?: boolean;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="mt-2 flex min-h-11 items-center gap-4">
      <span className={hidden ? "sr-only" : "w-24 shrink-0 text-muted"}>{label}</span>
      <input
        type="range"
        {...input}
        onChange={(event) => onChange(event.target.valueAsNumber)}
        className="h-11 min-w-0 grow accent-ink"
      />
    </label>
  );
}
