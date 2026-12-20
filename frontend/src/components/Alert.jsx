export default function Alert({ tone = "error", children, id }) {
  if (!children) return null;

  return (
    <p id={id} className={`alert alert--${tone}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}
