export default function Loading() {
  return (
    <div aria-label="Memuat data">
      <div className="skeleton mb-6" />
      <div className="stats-grid">
        {[1, 2, 3, 4].map((n) => (
          <div className="skeleton" key={n} />
        ))}
      </div>
      <div className="skeleton large" />
    </div>
  );
}
