export default function EmptyState({ message, children }) {
  return (
    <div className="dashboard-empty">
      <p>{message}</p>
      {children}
    </div>
  );
}
