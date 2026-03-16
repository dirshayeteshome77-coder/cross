import { SignInForm } from "@/components/signin-form";

const features = [
  {
    title: "Evidence capture",
    description:
      "Structured intake forms, required metadata, and Storage-backed uploads keep evidence organized.",
  },
  {
    title: "Reporting workflow",
    description:
      "Quarterly reporting stays aligned to the approved template with structured sections and evidence references.",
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
          <span className="eyebrow">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt=""
              className="eyebrow-icon"
              src="/brand/crossroads-international-logo.svg"
            />
            CROSS
          </span>
          <h1>Centralize evidence and keep reporting organized.</h1>
          <p className="lede">
            CROSS is the single-user workspace for organized stories, evidence
            verification, and quarterly narratives.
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
              Use your CROSS email and password to access the protected app
              workspace.
            </p>
          </header>

          <SignInForm nextPath={nextPath} />
        </div>
      </section>
    </main>
  );
}
