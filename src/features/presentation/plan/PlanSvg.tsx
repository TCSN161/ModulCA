/** 8.05: a plan drawing as DOM SVG (slides). The PDF twin is components/pdf/PlanPdf.tsx. */
import { points, type Drawing } from "./shapes";

export default function PlanSvg({ drawing, label, className }: { drawing: Drawing; label: string; className?: string }) {
  return (
    <svg viewBox={drawing.box.map((v) => Math.round(v * 100) / 100).join(" ")} role="img" aria-label={label} className={className} fontFamily="sans-serif">
      {drawing.shapes.map((s, i) => {
        if (s.k === "text") {
          return (
            <text key={i} x={s.x} y={s.y} fontSize={s.size} fontWeight={s.bold ? 700 : 400} fill={s.color} textAnchor={s.anchor ?? "start"}
              transform={s.rotate ? `rotate(${s.rotate} ${s.x} ${s.y})` : undefined}>
              {s.text}
            </text>
          );
        }
        const paint = { fill: s.fill ?? "none", stroke: s.stroke, strokeWidth: s.width, strokeDasharray: s.dash, opacity: s.opacity };
        if (s.k === "path") return <path key={i} d={s.d} {...paint} />;
        return s.open ? <polyline key={i} points={points(s.pts)} {...paint} /> : <polygon key={i} points={points(s.pts)} {...paint} />;
      })}
    </svg>
  );
}
