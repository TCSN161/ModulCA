import FloatingAIButton from "@/features/consultant/components/FloatingAIButton";
import CloudSyncProvider from "@/features/design/components/shared/CloudSyncProvider";
import FeedbackButton from "@/features/leads/components/FeedbackButton";

export function generateStaticParams() {
  return [{ id: "demo" }, { id: "guest" }];
}

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
  return (
    <CloudSyncProvider>
      {children}
      <FeedbackButton />
      <FloatingAIButton />
    </CloudSyncProvider>
  );
}
