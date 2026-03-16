"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ReportDraftEditor } from "@/components/report-draft-editor";

export default function ReportDraftDetailPage() {
  const params = useParams<{ id: string }>();
  const draftId = params?.id;

  if (!draftId) {
    return (
      <section className="page-card">
        <span className="eyebrow">Slice 5</span>
        <h2>Missing report draft ID</h2>
        <p>Open a draft from the report list to continue editing.</p>
        <div className="upload-action-row">
          <Link className="button-secondary upload-link-button" href="/app/reports">
            Back to report drafts
          </Link>
        </div>
      </section>
    );
  }

  return <ReportDraftEditor draftId={draftId} />;
}

