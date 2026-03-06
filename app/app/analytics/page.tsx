import { ModulePlaceholder } from "@/components/module-placeholder";

export default function AnalyticsPage() {
  return (
    <ModulePlaceholder
      description="Analytics will host the approved Power BI publish-to-web iframe once the reporting views and embed URL are ready."
      nextItems={[
        "Verify the Power BI embed URL is configured.",
        "Embed the publish-to-web iframe on this page.",
        "Confirm dashboards expose only aggregated, non-sensitive metrics.",
      ]}
      nowItems={[
        "Route is reserved for the future analytics embed.",
        "The environment helper already tracks Power BI config readiness.",
        "No iframe or external report is loaded in Slice 1.",
      ]}
      title="Analytics"
    />
  );
}
