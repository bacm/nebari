import { useId } from "react";
import { useTranslation } from "react-i18next";
import { countMarks, type Mark, markPath, type Pen, UNITS_WIDE } from "~/lib/design";

/** Shown over photos, whatever the theme. Each pen also has its own kind of line. */
const COLORS: Record<Pen, string> = { keep: "#4fd67a", cut: "#ff5a47", wire: "#ffb35c", silhouette: "#ffffff" };
const EDGE = "#1b1b19";

/** One line, with a dark edge so that it can be read on foliage as on the sky. */
function Line({ pen, path, width }: { pen: Pen; path: string; width: number }) {
  const common = { d: path, fill: "none", strokeLinejoin: "round", strokeLinecap: "round" } as const;
  return (
    <g data-pen={pen}>
      <path {...common} stroke={EDGE} strokeOpacity={0.75} strokeWidth={width * 1.8} />
      <path
        {...common}
        stroke={COLORS[pen]}
        strokeWidth={width}
        {...(pen === "cut" && { strokeDasharray: `${width * 1.6} ${width * 2.2}` })}
      />
      {/* Turns of wire around the branch. */}
      {pen === "wire" && (
        <path {...common} strokeLinecap="butt" stroke={EDGE} strokeWidth={width} strokeDasharray={`${width * 0.5} ${width}`} />
      )}
    </g>
  );
}

/** The marks of a design, to be placed over its photo. What is outside the silhouettes is darkened. */
export function Marks({
  marks,
  ratio,
  drawing,
  scale = 1,
}: {
  marks: Mark[];
  ratio: number;
  /** The mark being drawn, whose silhouette is not closed yet. */
  drawing?: Mark | null;
  /** How much the photo is enlarged: lines stay as thin on the screen, to follow a small branch. */
  scale?: number;
}) {
  const { t } = useTranslation();
  const id = useId();
  const height = UNITS_WIDE / ratio;
  const width = 9 / scale;
  const shapes = marks.filter(({ pen }) => pen === "silhouette");
  const all = { x: 0, y: 0, width: UNITS_WIDE, height };
  return (
    <svg
      viewBox={`0 0 ${UNITS_WIDE} ${height}`}
      role="img"
      aria-label={
        countMarks(marks)
          .map(({ pen, count }) => t(`design.count.${pen}`, { count }))
          .join(", ") || t("design.nothing")
      }
      className="pointer-events-none absolute inset-0 size-full"
    >
      {shapes.length > 0 && (
        <>
          <mask id={id} maskUnits="userSpaceOnUse" {...all}>
            <rect {...all} fill="#fff" />
            {shapes.map((mark, index) => (
              <path key={index} d={markPath(mark, ratio)} fill="#000" />
            ))}
          </mask>
          <rect {...all} fill="#141210" fillOpacity={0.68} mask={`url(#${id})`} data-veil="" />
        </>
      )}
      {/* Silhouettes first: the work on the branches is read above them. */}
      {[...shapes, ...marks.filter(({ pen }) => pen !== "silhouette")].map((mark, index) => (
        <Line key={index} pen={mark.pen} path={markPath(mark, ratio)} width={width} />
      ))}
      {drawing && (
        // Drawn open, like any other line, until the finger is lifted.
        <Line pen={drawing.pen} path={markPath({ ...drawing, pen: "keep" }, ratio)} width={width} />
      )}
    </svg>
  );
}

/** What a pen looks like, for its button and for the legend. */
export function PenSample({ pen }: { pen: Pen }) {
  return (
    <svg viewBox="0 0 40 24" aria-hidden="true" className="h-6 w-10 shrink-0">
      <Line pen={pen} width={4} path={pen === "silhouette" ? "M6 17C6 2 34 2 34 17Z" : "M5 17C14 17 20 6 35 7"} />
    </svg>
  );
}
