import { ModulePlaceholder } from "@/components/module-placeholder";

export default function VerificationPage() {
  return (
    <ModulePlaceholder
      description="Verification will focus on unverified evidence review, verification notes, and persistent status updates in Slice 4."
      nextItems={[
        "Load unverified evidence from Supabase.",
        "Add quick review actions and verification persistence.",
        "Capture timestamps and optional verification notes.",
      ]}
      nowItems={[
        "Module route is ready for future feature work.",
        "Access is limited to the mock authenticated shell.",
        "Verification actions are intentionally deferred.",
      ]}
      title="Verification"
    />
  );
}
