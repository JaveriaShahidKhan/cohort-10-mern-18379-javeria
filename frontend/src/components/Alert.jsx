export default function Alert({ tone = "error", children }) {
  if (!children) return null;

  return (
    <p className={`alert alert--${tone}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}
