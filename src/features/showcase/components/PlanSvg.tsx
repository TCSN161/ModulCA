/**
 * Schematic top view of a use: 3 × 3 m modules with the furniture of the same
 * data the concept render uses. South (entry) is at the bottom.
 * Not a construction drawing.
 */
import { cellsOf, moduleItems, type UseCase } from "../uses";

const WALL = "#1C1C19";

export default function PlanSvg({ use, label, className }: { use: UseCase; label: string; className?: string }) {
  const cells = cellsOf(use);
  const width = (Math.max(...cells.map((c) => c.col)) + 1) * 3;
  const depth = (Math.max(...cells.map((c) => c.row)) + 1) * 3;
  const at = (row: number, col: number) => use.modules[cells.findIndex((c) => c.row === row && c.col === col)];
  return (
    <svg viewBox={`-0.15 -0.15 ${width + 0.3} ${depth + 0.3}`} role="img" aria-label={label} className={className}>
      <rect x={0} y={0} width={width} height={depth} fill="#FEFDFB" />
      {use.modules.map((m, i) => {
        const { row, col } = cells[i];
        const west = at(row, col - 1);
        const east = at(row, col + 1);
        const closed = m.front === "solid" || m.front === "doors";
        // a closed module has its own wall towards an open one; glass stays a dashed joint
        const wallW = m.front !== "open" && (!west || (closed && west.front === "open"));
        const wallE = m.front !== "open" && (!east || (closed && east.front === "open"));
        return (
          <g key={i} transform={`translate(${col * 3} ${row * 3})`}>
            {moduleItems(m)
              .filter((it) => !it.outside)
              .map((it) => (
                <rect
                  key={it.id}
                  x={it.x}
                  y={it.z}
                  width={it.width}
                  height={it.depth}
                  rx={0.04}
                  fill={it.mountY ? "none" : "#E8E2D6"}
                  stroke="#8A7F6C"
                  strokeWidth={0.02}
                />
              ))}
            {m.front !== "open" && <rect x={0} y={0} width={3} height={0.12} fill={WALL} />}
            {m.front === "solid" && <rect x={0} y={2.88} width={3} height={0.12} fill={WALL} />}
            {m.front === "doors" && (
              <>
                <rect x={0} y={2.88} width={0.6} height={0.12} fill={WALL} />
                <rect x={2.4} y={2.88} width={0.6} height={0.12} fill={WALL} />
              </>
            )}
            {m.front === "glass" && <rect x={0} y={2.9} width={3} height={0.06} fill="#7FA6B5" />}
            {m.front === "open" && (
              <rect x={0} y={0} width={3} height={3} fill="none" stroke="#8A9A5B" strokeWidth={0.025} strokeDasharray="0.14 0.1" />
            )}
            {wallW && <rect x={0} y={0} width={0.12} height={3} fill={WALL} />}
            {wallE && <rect x={2.88} y={0} width={0.12} height={3} fill={WALL} />}
            {m.wallWest && <rect x={-0.06} y={0} width={0.12} height={3} fill={WALL} />}
            {west && !m.wallWest && (
              <line x1={0} y1={0} x2={0} y2={3} stroke="#8A7F6C" strokeWidth={0.03} strokeDasharray="0.1 0.08" />
            )}
          </g>
        );
      })}
    </svg>
  );
}
