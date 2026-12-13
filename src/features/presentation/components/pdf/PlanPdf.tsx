/** 8.05: a plan drawing as react-pdf SVG, fitted in w × h points. The slide twin is plan/PlanSvg.tsx. */
import { Path, Polygon, Polyline, Svg, Text } from "@react-pdf/renderer";
import { points, type Drawing } from "../../plan/shapes";
import { PDF_FONT } from "./fonts";

export function PlanPdf({ drawing, width, height }: { drawing: Drawing; width: number; height: number }) {
  const [x, y, w, h] = drawing.box;
  const k = Math.min(width / w, height / h);
  return (
    <Svg viewBox={`${x} ${y} ${w} ${h}`} style={{ width: w * k, height: h * k }}>
      {drawing.shapes.map((s, i) => {
        if (s.k === "text") {
          return (
            <Text key={i} x={s.x} y={s.y} fill={s.color} textAnchor={s.anchor ?? "start"}
              transform={s.rotate ? `rotate(${s.rotate}, ${s.x}, ${s.y})` : undefined}
              style={{ fontFamily: PDF_FONT, fontSize: s.size, fontWeight: s.bold ? "bold" : "normal" }}>
              {s.text}
            </Text>
          );
        }
        // react-pdf wants no undefined paint props
        const paint = {
          fill: s.fill ?? "none",
          ...(s.stroke ? { stroke: s.stroke, strokeWidth: s.width ?? 1 } : {}),
          ...(s.dash ? { strokeDasharray: s.dash } : {}),
          ...(s.opacity !== undefined ? { opacity: s.opacity } : {}),
        };
        if (s.k === "path") return <Path key={i} d={s.d} {...paint} />;
        return s.open ? <Polyline key={i} points={points(s.pts)} {...paint} /> : <Polygon key={i} points={points(s.pts)} {...paint} />;
      })}
    </Svg>
  );
}
