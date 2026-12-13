import QuoteRequest from "@/features/leads/components/QuoteRequest";
import P2PackagePage from "@/features/permit-package/components/P2PackagePage";

export default function Page() {
  return (
    // The package page has its own min-h-screen; without the override the form lands below an empty screen
    <div className="min-h-screen bg-gray-50 [&>:first-child]:min-h-0">
      <P2PackagePage />
      <div className="mx-auto max-w-3xl px-4 pb-24">
        <QuoteRequest />
      </div>
    </div>
  );
}
