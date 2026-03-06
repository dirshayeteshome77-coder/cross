import { SignInForm } from "@/components/signin-form";

const features = [
  {
    title: "Evidence capture",
    description:
      "Slice 2 will add structured intake forms, required metadata, and Supabase Storage uploads.",
  },
  {
    title: "Reporting workflow",
    description:
      "Quarterly reporting stays aligned to the approved template with structured sections and evidence references.",
  },
  {
    title: "Analytics boundary",
    description:
      "Power BI remains outside the app and will be embedded only through the approved publish-to-web iframe route.",
  },
];

type SignInPageProps = {
  searchParams: Promise<{
    next?: string | string[];
  }>;
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const nextPath = Array.isArray(params.next) ? params.next[0] : params.next;

  return (
    <main className="signin-shell">
      <section className="signin-card">
        <div className="signin-panel">
          <span className="eyebrow">CROSS</span>
          <h1>Centralize evidence and keep reporting organized.</h1>
          <p className="lede">
            CROSS is the single-user workspace for organized stories, evidence
            verification, quarterly narratives, and embedded Power BI reporting.
          </p>

          <div className="feature-list">
            {features.map((feature) => (
              <article className="feature-card" key={feature.title}>
                <h2>{feature.title}</h2>
                <p>{feature.description}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="signin-form-panel">
          <header className="panel-heading">
            <h2>Sign in</h2>
            <p>
              Use the temporary Slice 1 login to enter the app shell. Real
              Supabase authentication is deferred to a later slice.
            </p>
          </header>

          <SignInForm nextPath={nextPath} />
        </div>
      </section>
    </main>
  );
}
