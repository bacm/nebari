import { type PointerEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Form, Link, useNavigation } from "react-router";
import type { Point } from "~/lib/compare";
import { canAdd, type Mark, markAt, type Pen, PENS, toMark, WHOLE, zoomBy } from "~/lib/design";
import { Icon } from "./icon";
import { Marks, PenSample } from "./marks";
import { useUnsentWarning } from "./photo-upload";

type Tool = Pen | "eraser";

/** How far from a line, in pixels, a finger still erases it. */
const REACH = 22;

const barButton = "inline-flex size-12 shrink-0 items-center justify-center rounded-full disabled:opacity-35";

/** Draws on a photo, on the whole screen. Sends the marks as JSON with the fields given as children. */
export function DesignEditor({
  src,
  ratio,
  initial,
  cancelTo,
  problem,
  otherPhoto,
  children,
}: {
  src: string;
  ratio: number;
  initial: Mark[];
  cancelTo: string;
  /** Why the last attempt was not saved. */
  problem?: "notSaved" | "signedOut";
  /** Where to choose another photo, offered while nothing is drawn. */
  otherPhoto?: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const busy = useNavigation().state !== "idle";
  const [tool, setTool] = useState<Tool>("keep");
  const [history, setHistory] = useState({ steps: [initial], at: 0 });
  const [drawing, setDrawing] = useState<Mark | null>(null);
  const [zoom, setZoom] = useState(WHOLE);
  const area = useRef<HTMLDivElement>(null);
  const photo = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, Point>());
  /** What the fingers on the screen are doing, until the last one is lifted. */
  const gesture = useRef<Tool | "zoom" | null>(null);
  const path = useRef<Point[]>([]);

  const marks = history.steps[history.at];
  const changed = marks !== initial;
  useUnsentWarning(changed, "design.leave", busy);

  const update = (change: (marks: Mark[]) => Mark[]) =>
    setHistory(({ steps, at }) => {
      const next = change(steps[at]);
      return next === steps[at] ? { steps, at } : { steps: [...steps.slice(0, at + 1), next], at: at + 1 };
    });
  const step = (by: number) => setHistory(({ steps, at }) => ({ steps, at: at + by }));

  /** Pixels from the corner of the photo, as it is shown now. */
  function onPhoto({ x, y }: Point) {
    const { left, top, width, height } = photo.current!.getBoundingClientRect();
    return { at: { x: x - left, y: y - top }, size: { width, height } };
  }

  function erase(point: Point) {
    const { at, size } = onPhoto(point);
    update((marks) => {
      const index = markAt(marks, at, size, REACH);
      return index < 0 ? marks : marks.filter((_, other) => other !== index);
    });
  }

  /** Moves and enlarges the photo with what was under the fingers. */
  function pinch(from: Point[], to: Point[]) {
    const box = area.current!.getBoundingClientRect();
    const middle = ([a, b]: Point[]) => ({
      x: (a.x + b.x) / 2 - box.left - box.width / 2,
      y: (a.y + b.y) / 2 - box.top - box.height / 2,
    });
    const spread = ([a, b]: Point[]) => Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
    const size = { width: photo.current!.offsetWidth, height: photo.current!.offsetHeight };
    setZoom((zoom) => zoomBy(zoom, spread(to) / spread(from), middle(from), middle(to), size));
  }

  // On a computer, the wheel does what two fingers do. React cannot stop the browser from zooming the page too.
  useEffect(() => {
    const element = area.current!;
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      if (gesture.current) return;
      const box = element.getBoundingClientRect();
      const at = { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
      const size = { width: photo.current!.offsetWidth, height: photo.current!.offsetHeight };
      setZoom((zoom) => zoomBy(zoom, Math.exp(-event.deltaY / 300), at, at, size));
    };
    // A line that starts at the edge of the screen must not be taken by the iPhone for "go back".
    const touch = (event: TouchEvent) => event.preventDefault();
    element.addEventListener("wheel", wheel, { passive: false });
    element.addEventListener("touchstart", touch, { passive: false });
    return () => {
      element.removeEventListener("wheel", wheel);
      element.removeEventListener("touchstart", touch);
    };
  }, []);

  function press(event: PointerEvent<HTMLDivElement>) {
    // What is drawn while saving would not be saved.
    if (busy || event.button !== 0 || fingers.current.size === 2) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    fingers.current.set(event.pointerId, point);
    if (fingers.current.size === 2) {
      // The first finger was the start of a zoom, not of a line.
      gesture.current = "zoom";
      setDrawing(null);
      return;
    }
    if (tool === "eraser") {
      gesture.current = "eraser";
      return;
    }
    const { at, size } = onPhoto(point);
    const inside = at.x >= 0 && at.y >= 0 && at.x <= size.width && at.y <= size.height;
    if (!inside || !canAdd(marks)) return;
    gesture.current = tool;
    path.current = [at];
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    if (!fingers.current.has(event.pointerId)) return;
    const from = [...fingers.current.values()];
    const point = { x: event.clientX, y: event.clientY };
    fingers.current.set(event.pointerId, point);
    if (gesture.current === "zoom") {
      if (from.length === 2) pinch(from, [...fingers.current.values()]);
    } else if (gesture.current && gesture.current !== "eraser") {
      const { at, size } = onPhoto(point);
      path.current.push(at);
      setDrawing(toMark(gesture.current, path.current, size));
    }
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    if (!fingers.current.delete(event.pointerId) || fingers.current.size > 0) return;
    const done = event.type === "pointerup" ? gesture.current : null;
    // One mark at a time, and only once it is sure that the finger was not starting a zoom.
    if (done === "eraser") erase({ x: event.clientX, y: event.clientY });
    else if (done && done !== "zoom") {
      const mark = toMark(done, path.current, onPhoto({ x: 0, y: 0 }).size);
      if (mark) update((marks) => [...marks, mark]);
    }
    gesture.current = null;
    setDrawing(null);
  }

  return (
    // Always dark, like a lightbox: the photo is all there is to see.
    <Form
      method="post"
      className="fixed inset-0 flex touch-none flex-col bg-[#141210] pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] text-white select-none [-webkit-touch-callout:none]"
    >
      <input type="hidden" name="marks" value={JSON.stringify(marks)} />
      {children}
      <div className="flex items-center gap-1 px-2 py-1.5">
        <Link to={cancelTo} className={barButton}>
          <Icon name="close" />
          <span className="sr-only">{t("design.quit")}</span>
        </Link>
        {otherPhoto && marks.length === 0 && history.steps.length === 1 && (
          <Link to={otherPhoto} className="inline-flex min-h-12 items-center px-1 whitespace-nowrap underline underline-offset-4">
            {t("design.otherPhoto")}
          </Link>
        )}
        <span className="grow" />
        <button type="button" onClick={() => step(-1)} disabled={busy || history.at === 0} className={barButton}>
          <Icon name="undo" />
          <span className="sr-only">{t("design.undo")}</span>
        </button>
        <button
          type="button"
          onClick={() => step(1)}
          disabled={busy || history.at === history.steps.length - 1}
          className={barButton}
        >
          <Icon name="redo" />
          <span className="sr-only">{t("design.redo")}</span>
        </button>
        <button
          type="submit"
          disabled={busy || marks.length === 0}
          className="ml-1 min-h-11 rounded-full bg-white px-5 font-semibold text-[#1b1b19] disabled:opacity-35"
        >
          {t(busy ? "form.saving" : "form.save")}
        </button>
      </div>
      {problem && !busy && (
        <p role="alert" className="bg-[#a3281d] px-5 py-2">
          {t(`design.${problem}`)}
        </p>
      )}

      <div
        ref={area}
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        role="group"
        aria-label={t("design.surface")}
        className={`@container-[size] relative flex min-h-0 grow items-center justify-center overflow-hidden ${
          tool === "eraser" ? "cursor-pointer" : "cursor-crosshair"
        }`}
      >
        <div
          ref={photo}
          className="relative shrink-0"
          style={{
            width: `min(100cqw, ${ratio * 100}cqh)`,
            aspectRatio: ratio,
            transform: `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})`,
          }}
        >
          <img src={src} alt="" draggable={false} className="pointer-events-none size-full" />
          <Marks marks={marks} drawing={drawing} ratio={ratio} scale={zoom.scale} />
        </div>
      </div>

      <p className="min-h-14 px-5 pt-2 text-center text-[0.95rem] text-white/80">{t(`design.hint.${tool}`)}</p>
      <fieldset className="mx-auto grid w-full max-w-lg grid-cols-5 gap-1 px-2 pb-2">
        <legend className="sr-only">{t("design.tools")}</legend>
        {([...PENS, "eraser"] as const).map((value) => (
          <label
            key={value}
            className="relative flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl text-[0.8rem] font-medium has-checked:bg-white/20 has-focus-visible:outline-2 has-focus-visible:outline-white"
          >
            <input
              type="radio"
              // Without a name, it is not sent with the drawing.
              checked={tool === value}
              onChange={() => setTool(value)}
              className="sr-only"
            />
            {value === "eraser" ? <Icon name="erase" /> : <PenSample pen={value} />}
            {t(`design.tool.${value}`)}
          </label>
        ))}
      </fieldset>
    </Form>
  );
}
