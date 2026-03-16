"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { EvidenceDetailForm } from "@/components/evidence-detail-form";

export default function EvidenceDetailPage() {
  const params = useParams<{ id: string }>();
  const evidenceId = params?.id;

  if (!evidenceId) {
    return (
      <section className="page-card">
        <span className="eyebrow">Evidence detail</span>
        <h2>Missing evidence ID</h2>
        <p>Open a record from the library to access detail editing.</p>
        <div className="upload-action-row">
          <Link className="button-secondary upload-link-button" href="/app/library">
            Back to Evidence Library
          </Link>
        </div>
      </section>
    );
  }

  return <EvidenceDetailForm evidenceId={evidenceId} />;
}
