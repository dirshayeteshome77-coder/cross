import { getEnvChecklist } from "@/lib/env";

export default function HomePage() {
  const envChecklist = getEnvChecklist();

  return (
    <>
      <section className="page-card">
        <span className="eyebrow">Home</span>
        <h2>Slice 1 app shell</h2>
        <p>
          This dashboard is intentionally lightweight. It confirms the protected
          app shell works and surfaces the environment values needed before
          Supabase and Power BI are wired into later slices.
        </p>

        <div className="page-grid">
          <article className="page-panel">
            <h3>Current scope</h3>
            <ul>
              <li>Mock sign-in using localStorage.</li>
              <li>Protected navigation for all `/app/*` routes.</li>
              <li>Placeholder pages for each approved module.</li>
            </ul>
          </article>

          <article className="page-panel">
            <h3>Next slices</h3>
            <ul>
              <li>Slice 2: upload flow and Supabase Storage integration.</li>
              <li>Slice 3: searchable evidence library and filters.</li>
              <li>Slice 6: embedded Power BI analytics page.</li>
            </ul>
          </article>
        </div>
      </section>

      <section className="page-card">
        <span className="eyebrow">Environment</span>
        <h2>Configuration readiness</h2>
        <p>
          These values are not required for the mock Slice 1 shell, but the app
          now exposes a safe config helper so later slices can fail explicitly
          when setup is incomplete.
        </p>

        <ul className="status-list">
          {envChecklist.map((item) => (
            <li className="status-item" key={item.key}>
              <span>{item.label}</span>
              <span
                className={`status-pill ${
                  item.configured ? "status-ready" : "status-pending"
                }`}
              >
                {item.configured ? "Configured" : "Pending"}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
