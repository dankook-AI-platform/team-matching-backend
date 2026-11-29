export default function PageFrame({ title, children }) {
  return (
    <section className="card">
      <h1>{title}</h1>
      {children}
    </section>
  );
}
