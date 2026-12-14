"use client";

/** 5.38: the garden the user chose, for the open project (null = none). */
import { useMemo } from "react";
import { useDesignStore } from "@/features/design/store";
import { useLandStore } from "@/features/land/store";
import { generateSite } from "./generate";
import type { SiteLayout } from "./types";

export function useSiteLayout(): SiteLayout | null {
  const style = useDesignStore((s) => s.viewerPrefs.garden);
  const extras = useDesignStore((s) => s.viewerPrefs.gardenExtras);
  const modules = useDesignStore((s) => s.modules);
  const polygon = useLandStore((s) => s.polygon);
  const rotationDeg = useLandStore((s) => s.gridRotation);
  return useMemo(() => (style ? generateSite({ modules, polygon, rotationDeg }, style, extras) : null), [style, extras, modules, polygon, rotationDeg]);
}
