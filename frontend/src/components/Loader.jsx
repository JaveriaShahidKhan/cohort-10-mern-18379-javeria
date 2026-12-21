import Logo from "./Logo";

export default function Loader({ label = "Loading..." }) {
  return (
    <div className="loader" role="status" aria-live="polite">
      <Logo variant="icon" size={40} className="loader__logo" />
      <div className="loader__status">
        <span className="loader__spinner" aria-hidden="true" />
        <span className="loader__label">{label}</span>
      </div>
    </div>
  );
}
