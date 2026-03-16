const blockers = [
  { label: "Unverified backlog", count: 6 },
  { label: "Missing keywords", count: 4 },
  { label: "Missing report mapping", count: 3 },
  { label: "Verified evidence ready", count: 28, positive: true },
];

const libraryRows = [
  {
    title: "Youth training photo set",
    partner: "Partner A",
    theme: "Education",
    quarter: "Q2 2026",
    type: "photo",
    verified: "Verified",
  },
  {
    title: "Community feedback note",
    partner: "Partner B",
    theme: "Advocacy",
    quarter: "Q2 2026",
    type: "note",
    verified: "Unverified",
  },
  {
    title: "Volunteer final report",
    partner: "Partner A",
    theme: "Human Rights",
    quarter: "Q2 2026",
    type: "pdf",
    verified: "Verified",
  },
];

const verificationRows = [
  "Community feedback note",
  "Field visit summary",
  "Partner attendance sheet",
];

const reportSections = [
  "1. Country Summary",
  "2. Tracking Indicators",
  "3. Special Projects",
  "4. Volunteers",
];

const settingsRows = [
  { table: "Partners", value: "Partner A", status: "Active" },
  { table: "Themes", value: "Education", status: "Active" },
  { table: "Report Sections", value: "Tracking Indicators", status: "Active" },
];

export default function TrainingHandbookPreviewPage() {
  return (
    <main className="shell-bg handbook-preview-shell">
      <div className="handbook-preview-stack">
        <section className="page-card dashboard-shell" data-shot="home-dashboard">
          <span className="eyebrow">Home</span>
          <h2>Reporting readiness dashboard</h2>
          <p>
            Start here each day. The dashboard shows what needs attention first and
            links you to the next action.
          </p>

          <div className="dashboard-metric-grid">
            {blockers.map((blocker) => (
              <article
                className={`dashboard-metric-card ${
                  blocker.positive ? "dashboard-metric-card-positive" : ""
                }`}
                key={blocker.label}
              >
                <span className="dashboard-metric-label">{blocker.label}</span>
                <strong className="dashboard-metric-value">{blocker.count}</strong>
                <p className="helper">
                  {blocker.positive
                    ? "Evidence that is already ready for reporting reuse."
                    : "Items that should be cleared before report drafting."}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="page-card upload-shell" data-shot="upload-page">
          <span className="eyebrow">Upload</span>
          <h2>Upload Evidence</h2>
          <p>
            Save a file or a note, then add the core details that make it easy to
            find later.
          </p>

          <div className="upload-grid">
            <div className="field">
              <label>Title</label>
              <input readOnly value="Youth training photo set" />
            </div>
            <div className="field">
              <label>Event Date</label>
              <input readOnly value="2026-08-14" />
            </div>
            <div className="field">
              <label>Partner</label>
              <input readOnly value="Partner A" />
            </div>
            <div className="field">
              <label>Theme</label>
              <input readOnly value="Education" />
            </div>
            <div className="field">
              <label>Evidence Type</label>
              <input readOnly value="Photo" />
            </div>
            <div className="field">
              <label>Keywords</label>
              <input readOnly value="training, youth, workshop" />
            </div>
          </div>
        </section>

        <section className="page-card library-shell" data-shot="library-page">
          <span className="eyebrow">Library</span>
          <h2>Evidence Library</h2>
          <p>
            Search, filter, and review evidence. Verified items appear first by
            default.
          </p>

          <div className="library-summary-row">
            <span>Showing page 1 of 1</span>
            <span>3 total item(s)</span>
            <span>2 verified on this page</span>
            <span>1 needs keywords</span>
          </div>

          <div className="library-table-wrap">
            <table className="library-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Partner</th>
                  <th>Theme</th>
                  <th>Quarter</th>
                  <th>Type</th>
                  <th>Verified</th>
                </tr>
              </thead>
              <tbody>
                {libraryRows.map((row) => (
                  <tr key={row.title}>
                    <td>{row.title}</td>
                    <td>{row.partner}</td>
                    <td>{row.theme}</td>
                    <td>{row.quarter}</td>
                    <td className="library-uppercase">{row.type}</td>
                    <td>
                      <span
                        className={`status-pill ${
                          row.verified === "Verified"
                            ? "status-ready"
                            : "status-pending"
                        }`}
                      >
                        {row.verified}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="page-card" data-shot="verification-page">
          <span className="eyebrow">Verification</span>
          <h2>Verification Queue</h2>
          <p>
            Review unverified evidence and mark it ready when the details are
            complete and correct.
          </p>

          <div className="settings-evidence-list">
            {verificationRows.map((row) => (
              <div className="settings-evidence-row" key={row}>
                <div>
                  <strong>{row}</strong>
                  <p className="helper">Awaiting verification</p>
                </div>
                <button className="button-secondary" type="button">
                  Mark verified
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="page-card report-shell" data-shot="report-page">
          <span className="eyebrow">Reports</span>
          <h2>Quarterly Report Draft</h2>
          <p>
            Complete each section, attach supporting evidence, then save and export
            the draft.
          </p>

          <div className="report-header-card">
            <div className="report-meta-row">
              <span>Quarter: Q2 2026</span>
              <span>Evidence in scope: 28</span>
              <span>Evidence used: 9</span>
            </div>
          </div>

          <div className="report-builder-row-list">
            {reportSections.map((section) => (
              <article className="report-builder-row-card" key={section}>
                <strong>{section}</strong>
                <p className="helper">
                  Add narrative text and attach the best supporting evidence for this
                  section.
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="page-card settings-shell" data-shot="settings-page">
          <span className="eyebrow">Settings</span>
          <h2>Taxonomy Settings</h2>
          <p>
            Maintain the lists used across the app, such as partners, themes, and
            report sections.
          </p>

          <div className="settings-evidence-list">
            {settingsRows.map((row) => (
              <div className="settings-evidence-row" key={`${row.table}-${row.value}`}>
                <div>
                  <strong>{row.table}</strong>
                  <p className="helper">{row.value}</p>
                </div>
                <span className="status-pill status-ready">{row.status}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
