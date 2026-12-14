import Link from "next/link";
import { useUiText } from "@/i18n/useUiText";

/**
 * Status line shown UNDER the render viewport. It used to be an overlay, which
 * hid the live 3D preview the user needs in order to see what will be rendered.
 */
export default function RenderStatusBar({
  aiMode,
  loading,
  error,
  showPreviewHint,
  engineLabel,
  elapsed,
  quotaError,
  retryWait,
  onRetry,
}: {
  aiMode: boolean;
  loading: boolean;
  error: string | null;
  /** True while the viewport shows the live 3D scene */
  showPreviewHint: boolean;
  engineLabel: string;
  elapsed: number;
  quotaError: boolean;
  retryWait: number;
  onRetry: () => void;
}) {
  const tx = useUiText();
  const box = "mx-auto -mt-4 flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-lg border px-4 py-2 text-xs";
  const style = { maxWidth: 800 };

  if (aiMode && loading) {
    return (
      <div className={`${box} border-brand-amber-300 bg-brand-amber-50`} style={style} role="status" data-testid="render-status">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-brand-amber-500 border-t-transparent" />
        <span className="font-medium text-brand-teal-800">{tx("Generating with")} {engineLabel}...</span>
        <span className="text-gray-500">{elapsed}{tx("s elapsed — typically takes 30-90 seconds")}</span>
      </div>
    );
  }

  if (aiMode && error) {
    return (
      <div className={`${box} border-red-200 bg-red-50`} style={style} role="alert" data-testid="render-status">
        <span className="font-bold uppercase text-red-700">{tx("Error")}</span>
        <span className="text-gray-700">{error}</span>
        {quotaError ? (
          <Link href="/pricing" className="rounded-lg bg-brand-amber-500 px-3 py-1.5 font-semibold text-white hover:bg-brand-amber-600">
            {tx("Upgrade")}
          </Link>
        ) : (
          <>
            <button type="button" onClick={onRetry} disabled={retryWait > 0} className="rounded-lg bg-brand-amber-500 px-3 py-1.5 font-semibold text-white hover:bg-brand-amber-600 disabled:cursor-wait disabled:opacity-50">
              {retryWait > 0 ? `${tx("Try Again")} (${retryWait}s)` : tx("Try Again")}
            </button>
            <span className="text-[10px] text-gray-500">{tx("Tip: try \"Draft\" resolution for faster results")}</span>
          </>
        )}
      </div>
    );
  }

  if (!showPreviewHint) return null;

  return (
    <div className={`${box} border-gray-200 bg-white text-gray-600`} style={style} data-testid="render-status">
      {aiMode
        ? `${tx("Live 3D preview. Click \"Generate\" for a photorealistic render.")} (${engineLabel})`
        : tx("Live 3D Preview — Click \"Generate Render\" to capture high-quality image")}
    </div>
  );
}
