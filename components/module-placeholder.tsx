type ModulePlaceholderProps = {
  title: string;
  description: string;
  nowItems: string[];
  nextItems: string[];
};

export function ModulePlaceholder({
  title,
  description,
  nowItems,
  nextItems,
}: ModulePlaceholderProps) {
  return (
    <section className="page-card">
      <span className="eyebrow">Slice 1 placeholder</span>
      <h2>{title}</h2>
      <p>{description}</p>

      <div className="page-grid">
        <article className="page-panel">
          <h3>Available now</h3>
          <ul>
            {nowItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>

        <article className="page-panel">
          <h3>Planned next</h3>
          <ul>
            {nextItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>
      </div>
    </section>
  );
}
