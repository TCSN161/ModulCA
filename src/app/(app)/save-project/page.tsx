import type { Metadata } from "next";
import SaveGuestProjectPage from "@/features/guest-project/components/SaveGuestProjectPage";

export const metadata: Metadata = { title: "Save your annex", robots: { index: false } };

export default function Page() {
  return <SaveGuestProjectPage />;
}
