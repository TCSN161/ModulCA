"use client";

import React from "react";
import { MODULE_TYPES } from "@/shared/types";
import type { ModuleConfig, WallSide, WallType } from "../../store";
import { roomGroups } from "../../rooms";
import { FLOOR_MATERIALS } from "../../layouts";
import { getModuleLayout } from "../../layoutRotation";
import { resolveDoor, type Door } from "../../door";
import { houseDoors, withHouseDoors } from "../../houseDoors";
import { applyOverride } from "../../rules/adapt";
import { DoorPlanSvg } from "../shared/DoorPlanSvg";
import { cellKey } from "../../houseWalls";
import { deriveWalls, drawnWallType } from "../../sharedWalls";
import { useUiText } from "@/i18n/useUiText";
import { useModuleText } from "@/i18n/useModuleText";

const CELL = 300; // px per 3m module
const WALL = 12;
const SCALE = CELL / 3; // 100px per meter
const WIDE_WINDOW_WIDTH = 120; // px width of window opening
const HIGH_WINDOW_WIDTH = 60; // A2: small high window
const PADDING = 40; // px padding around the whole SVG

interface Props {
  modules: ModuleConfig[];
  selectedModule: { row: number; col: number } | null;
  onSelectModule: (m: { row: number; col: number }) => void;
  /** A2: modules picked with Shift + click ("row,col"). */
  selectedKeys?: string[];
  onToggleModule?: (m: { row: number; col: number }) => void;
  /** A2: click on the line between two modules (east / south side of row/col). */
  onWallClick?: (row: number, col: number, side: WallSide, at: { x: number; y: number }) => void;
  /** Text under the name of a room of 2+ modules ({n} = module count). */
  roomLabel?: string;
  /** Hover text of a door that hits furniture ({items} = what it hits). */
  blockedLabel?: string;
}

/** Render an SVG wall segment based on its type */
function renderWall(
  key: string,
  wallType: WallType,
  x1: number, y1: number, x2: number, y2: number,
  color: string,
  isHorizontal: boolean,
  side: WallSide,
  door: Door,
  /** Text when the door hits furniture: the leaf turns red. */
  blocked: string | undefined,
): React.ReactNode[] {
  const elements: React.ReactNode[] = [];

  if (wallType === "none") return elements;

  if (wallType === "solid") {
    elements.push(
      <line key={key} x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={WALL} />
    );
    return elements;
  }

  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;

  if (wallType === "window" || wallType === "window-high") {
    // Solid wall with a glass (blue) section in the middle; the high window is half as wide (A2)
    const WINDOW_WIDTH = wallType === "window-high" ? HIGH_WINDOW_WIDTH : WIDE_WINDOW_WIDTH;
    if (isHorizontal) {
      elements.push(
        <line key={`${key}-l`} x1={x1} y1={y1} x2={midX - WINDOW_WIDTH / 2} y2={y1} stroke={color} strokeWidth={WALL} />,
        <line key={`${key}-r`} x1={midX + WINDOW_WIDTH / 2} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={WALL} />,
        <line key={`${key}-glass`} x1={midX - WINDOW_WIDTH / 2} y1={y1} x2={midX + WINDOW_WIDTH / 2} y2={y1} stroke="#5bb8f0" strokeWidth={WALL - 2} strokeLinecap="round" />,
        // Window tick marks
        <line key={`${key}-t1`} x1={midX - WINDOW_WIDTH / 2} y1={y1 - WALL / 2 - 2} x2={midX - WINDOW_WIDTH / 2} y2={y1 + WALL / 2 + 2} stroke={color} strokeWidth={2} />,
        <line key={`${key}-t2`} x1={midX + WINDOW_WIDTH / 2} y1={y1 - WALL / 2 - 2} x2={midX + WINDOW_WIDTH / 2} y2={y1 + WALL / 2 + 2} stroke={color} strokeWidth={2} />,
      );
    } else {
      elements.push(
        <line key={`${key}-l`} x1={x1} y1={y1} x2={x1} y2={midY - WINDOW_WIDTH / 2} stroke={color} strokeWidth={WALL} />,
        <line key={`${key}-r`} x1={x1} y1={midY + WINDOW_WIDTH / 2} x2={x2} y2={y2} stroke={color} strokeWidth={WALL} />,
        <line key={`${key}-glass`} x1={x1} y1={midY - WINDOW_WIDTH / 2} x2={x1} y2={midY + WINDOW_WIDTH / 2} stroke="#5bb8f0" strokeWidth={WALL - 2} strokeLinecap="round" />,
        <line key={`${key}-t1`} x1={x1 - WALL / 2 - 2} y1={midY - WINDOW_WIDTH / 2} x2={x1 + WALL / 2 + 2} y2={midY - WINDOW_WIDTH / 2} stroke={color} strokeWidth={2} />,
        <line key={`${key}-t2`} x1={x1 - WALL / 2 - 2} y1={midY + WINDOW_WIDTH / 2} x2={x1 + WALL / 2 + 2} y2={midY + WINDOW_WIDTH / 2} stroke={color} strokeWidth={2} />,
      );
    }
    return elements;
  }

  if (wallType === "door") {
    // the one door of this wall (houseDoors.ts), drawn by the module that builds it
    elements.push(<DoorPlanSvg key={`${key}-door`} side={side} door={door} x1={x1} y1={y1} x2={x2} y2={y2} wallColor={color} wallWidth={WALL} blocked={blocked} />);
    return elements;
  }

  // "shared" — same room (A2): open, no wall; a faint dashed line marks the module joint
  elements.push(
    <line
      key={key}
      x1={x1} y1={y1} x2={x2} y2={y2}
      stroke="#c8e6c9" strokeWidth={1} strokeDasharray="6 4"
      opacity={0.6}
    />,
  );

  return elements;
}

export default function CombinedFloorPlan({
  modules: rawModules, selectedModule, onSelectModule, selectedKeys = [], onToggleModule, onWallClick, roomLabel, blockedLabel = "{items}",
}: Props) {
  const tx = useUiText();
  const { typeName, roomLabel: moduleName } = useModuleText();
  const modules = withHouseDoors(rawModules);
  if (modules.length === 0) return null;
  const occupied = new Set(modules.map((m) => `${m.row},${m.col}`));
  const blocked = new Map(houseDoors(rawModules).filter((d) => d.blockedBy.length > 0).map((d) =>
    [`${d.row},${d.col},${d.side}`, blockedLabel.replace("{items}", d.blockedBy.map((b) => tx(b.label)).join(", "))]));
  const doorArgs = (m: ModuleConfig, s: WallSide) => [resolveDoor(m, s), blocked.get(`${m.row},${m.col},${s}`)] as const;
  // 5.36: one wall per joint (sharedWalls.ts): a shared wall drawn once by its owner
  // (resolved type), an open joint once; "none" = the neighbour draws it
  const walls = deriveWalls(modules);
  const wt = (m: ModuleConfig, s: WallSide) => drawnWallType(walls.get(cellKey(m.row, m.col))![s], s);
  // A2: one name per room — the first module of a room of 2+ modules carries it
  const roomSize = new Map<string, number>();
  for (const room of roomGroups(modules)) {
    room.forEach((m, i) => roomSize.set(`${m.row},${m.col}`, i === 0 ? room.length : 0));
  }

  // Compute bounding box of the grid
  const minRow = Math.min(...modules.map((m) => m.row));
  const maxRow = Math.max(...modules.map((m) => m.row));
  const minCol = Math.min(...modules.map((m) => m.col));
  const maxCol = Math.max(...modules.map((m) => m.col));

  const cols = maxCol - minCol + 1;
  const rows = maxRow - minRow + 1;

  const svgW = cols * CELL + WALL * 2 + PADDING * 2;
  const svgH = rows * CELL + WALL * 2 + PADDING * 2;
  /** Top-left corner of a module. */
  const corner = (m: { row: number; col: number }) => ({
    x: PADDING + WALL + (m.col - minCol) * CELL, y: PADDING + WALL + (m.row - minRow) * CELL,
  });

  return (
    <div className="flex flex-col items-center">
      <svg width={svgW} height={svgH} className="rounded-lg select-none">
        {/* Background */}
        <rect width={svgW} height={svgH} fill="#F9FAFB" rx={8} />

        {/* Floors first: a door may open over the next module's floor */}
        {modules.map((mod) => (
          <rect key={`floor-${mod.row}-${mod.col}`} x={corner(mod).x} y={corner(mod).y} width={CELL} height={CELL}
            fill={FLOOR_MATERIALS.find((f) => f.id === mod.floorFinish)?.color || "#FFFFFF"} />
        ))}

        {modules.map((mod) => {
          const mt = MODULE_TYPES.find((t) => t.id === mod.moduleType);
          const color = mt?.color || "#888";
          const { furniture, overrides } = getModuleLayout(mod);

          const isSelected =
            selectedModule?.row === mod.row && selectedModule?.col === mod.col;

          // Position of this module's top-left corner in SVG
          const { x: ox, y: oy } = corner(mod);

          return (
            <g
              key={`${mod.row}-${mod.col}`}
              onClick={(e) => (e.shiftKey && onToggleModule ? onToggleModule : onSelectModule)({ row: mod.row, col: mod.col })}
              data-testid={`plan-module-${mod.row}-${mod.col}`}
              className="cursor-pointer"
            >
              {/* Click area */}
              <rect x={ox} y={oy} width={CELL} height={CELL} fill="transparent" />

              {/* A2: multi-selection (Shift + click) */}
              {selectedKeys.includes(`${mod.row},${mod.col}`) && (
                <rect x={ox + 6} y={oy + 6} width={CELL - 12} height={CELL - 12}
                  fill="#0f766e" fillOpacity={0.08} stroke="#0f766e" strokeWidth={2} strokeDasharray="8 4" rx={6} />
              )}

              {/* Selection highlight */}
              {isSelected && (
                <rect
                  x={ox - 3}
                  y={oy - 3}
                  width={CELL + 6}
                  height={CELL + 6}
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth={4}
                  rx={4}
                />
              )}

              {/* Walls — render based on wallConfigs (solid/window/door/none/shared) */}
              {/* North wall (top) */}
              {renderWall(
                `${mod.row}-${mod.col}-n`, wt(mod, "north"),
                ox, oy, ox + CELL, oy, color, true, "north", ...doorArgs(mod, "north"),
              )}
              {/* South wall (bottom) */}
              {renderWall(
                `${mod.row}-${mod.col}-s`, wt(mod, "south"),
                ox, oy + CELL, ox + CELL, oy + CELL, color, true, "south", ...doorArgs(mod, "south"),
              )}
              {/* West wall (left) */}
              {renderWall(
                `${mod.row}-${mod.col}-w`, wt(mod, "west"),
                ox, oy, ox, oy + CELL, color, false, "west", ...doorArgs(mod, "west"),
              )}
              {/* East wall (right) */}
              {renderWall(
                `${mod.row}-${mod.col}-e`, wt(mod, "east"),
                ox + CELL, oy, ox + CELL, oy + CELL, color, false, "east", ...doorArgs(mod, "east"),
              )}

              {/* Furniture */}
              {furniture.map((raw) => {
                const item = applyOverride(raw, overrides[raw.id]);
                const px = ox + item.x * SCALE;
                const py = oy + item.z * SCALE;
                const pw = item.width * SCALE;
                const ph = item.depth * SCALE;
                return (
                  <g key={`${mod.row}-${mod.col}-${item.id}`}>
                    <rect
                      x={px}
                      y={py}
                      width={pw}
                      height={ph}
                      fill={item.color}
                      fillOpacity={0.3}
                      stroke={item.color}
                      strokeWidth={1}
                      rx={3}
                    />
                    <text
                      x={px + pw / 2}
                      y={py + ph / 2 + 3}
                      textAnchor="middle"
                      className="text-[6px] font-bold uppercase"
                      fill="#555"
                    >
                      {tx(item.label)}
                    </text>
                  </g>
                );
              })}

              {/* Module label (centered); a room of 2+ modules shows one name (A2) */}
              {roomSize.get(`${mod.row},${mod.col}`) !== 0 && (<>
              <rect
                x={ox + CELL / 2 - 40}
                y={oy + CELL - 28}
                width={80}
                height={18}
                rx={4}
                fill={color}
                fillOpacity={0.85}
              />
              <text
                x={ox + CELL / 2}
                y={oy + CELL - 16}
                textAnchor="middle"
                className="text-[9px] font-bold"
                fill="white"
              >
                {moduleName(mod.moduleType, mod.label)}
              </text>
              {(roomSize.get(`${mod.row},${mod.col}`) ?? 1) > 1 && roomLabel && (
                <text x={ox + CELL / 2} y={oy + CELL - 34} textAnchor="middle" className="text-[9px] font-semibold" fill="#0f766e">
                  {roomLabel.replace("{n}", String(roomSize.get(`${mod.row},${mod.col}`)))}
                </text>
              )}
              </>)}
            </g>
          );
        })}

        {/* A2: click targets on the line between two modules (east / south of each) */}
        {onWallClick && modules.flatMap((mod) => {
          const ox = PADDING + WALL + (mod.col - minCol) * CELL;
          const oy = PADDING + WALL + (mod.row - minRow) * CELL;
          return (["east", "south"] as WallSide[])
            .filter((side) => occupied.has(side === "east" ? `${mod.row},${mod.col + 1}` : `${mod.row + 1},${mod.col}`))
            .map((side) => {
              const [x1, y1, x2, y2] = side === "east"
                ? [ox + CELL, oy + 30, ox + CELL, oy + CELL - 30]
                : [ox + 30, oy + CELL, ox + CELL - 30, oy + CELL];
              return (
                <line
                  key={`hit-${mod.row}-${mod.col}-${side}`}
                  x1={x1} y1={y1} x2={x2} y2={y2}
                  stroke="#0f766e" strokeOpacity={0} strokeWidth={18}
                  className="cursor-pointer hover:[stroke-opacity:0.25]"
                  data-testid={`plan-wall-${mod.row}-${mod.col}-${side}`}
                  onClick={(e) => { e.stopPropagation(); onWallClick(mod.row, mod.col, side, { x: e.clientX, y: e.clientY }); }}
                />
              );
            });
        })}
      </svg>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-gray-500">
        {MODULE_TYPES.filter((mt) => modules.some((m) => m.moduleType === mt.id)).map(
          (mt) => (
            <div key={mt.id} className="flex items-center gap-1.5">
              <div
                className="h-3 w-3 rounded"
                style={{ backgroundColor: mt.color }}
              />
              <span>{typeName(mt.id)}</span>
            </div>
          )
        )}
        <div className="ml-4 flex items-center gap-1.5">
          <div className="h-px w-8 bg-blue-400" style={{ height: 3 }} />
          <span>{tx("Window")}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-px w-8 border-t-2 border-dashed border-gray-400" />
          <span>{tx("Door / Shared")}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-3 rounded border-2 border-amber-400" />
          <span>{tx("Selected")}</span>
        </div>
      </div>

      {/* Scale */}
      <div className="mt-3 flex items-center gap-2 text-[10px] text-gray-400">
        <div className="flex items-center gap-1">
          <div className="h-px w-16 bg-gray-300" />
          <div className="h-2 w-px bg-gray-300" />
        </div>
        {tx("SCALE 1:50 · Each module 3m × 3m")}
      </div>
    </div>
  );
}
