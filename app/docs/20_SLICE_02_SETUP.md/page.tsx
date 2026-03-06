import { readFile } from "node:fs/promises";
import path from "node:path";

export const metadata = {
  title: "CROSS Slice 2 Setup",
};

export default async function Slice02SetupDocPage() {
  const filePath = path.join(
    process.cwd(),
    "docs",
    "20_SLICE_02_SETUP.md",
  );
  const content = await readFile(filePath, "utf8");

  return (
    <main className="shell-bg">
      <section className="page-card doc-page">
        <span className="eyebrow">Setup guide</span>
        <h2>docs/20_SLICE_02_SETUP.md</h2>
        <p>
          This in-app view mirrors the repository setup guide so missing taxonomy
          or policy issues can be resolved directly from the upload flow.
        </p>
        <pre>{content}</pre>
      </section>
    </main>
  );
}
