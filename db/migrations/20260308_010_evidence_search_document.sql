alter table evidence_items
add column if not exists search_document tsvector generated always as (
  setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
  setweight(to_tsvector('simple', coalesce(keywords, '')), 'B') ||
  setweight(to_tsvector('simple', coalesce(notes, '')), 'C')
) stored;

create index if not exists idx_evidence_items_search_document
  on evidence_items using gin (search_document);
