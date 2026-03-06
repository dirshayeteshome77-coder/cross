import { ModulePlaceholder } from "@/components/module-placeholder";

export default function ReportsPage() {
  return (
    <ModulePlaceholder
      description="Quarterly Report Builder will follow the approved nine-section structure and support evidence-linked narrative drafting."
      nextItems={[
        "Build the report header with quarter selection and scope filters.",
        "Add structured section forms from the quarterly reporting spec.",
        "Persist report drafts before export logic is added.",
      ]}
      nowItems={[
        "Route exists under the protected app shell.",
        "Naming matches the left-nav information architecture.",
        "No report drafting or export logic is implemented yet.",
      ]}
      title="Quarterly Report Builder"
    />
  );
}
