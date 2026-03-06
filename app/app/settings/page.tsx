import { ModulePlaceholder } from "@/components/module-placeholder";

export default function SettingsPage() {
  return (
    <ModulePlaceholder
      description="Settings will manage taxonomy tables such as partners, themes, locations, program types, report sections, and evidence types."
      nextItems={[
        "Read dropdown taxonomies from Supabase.",
        "Add create, edit, activate, and deactivate actions.",
        "Keep settings simple and single-user, without extra role logic.",
      ]}
      nowItems={[
        "Protected route is available from the left navigation.",
        "Module scope is documented and reserved.",
        "No CRUD logic is implemented yet.",
      ]}
      title="Settings"
    />
  );
}
