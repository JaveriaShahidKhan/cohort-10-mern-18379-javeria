import logoFullLight from "../assets/logo.png";
import logoFullDark from "../assets/logo-dark.png";
import logoIconLight from "../assets/logo-icon.png";
import logoIconDark from "../assets/logo-icon-dark.png";

const VARIANTS = {
  full: {
    light: logoFullLight,
    dark: logoFullDark,
    width: 653,
    height: 200,
  },
  icon: {
    light: logoIconLight,
    dark: logoIconDark,
    width: 210,
    height: 256,
  },
};

// Renders the Notemind logo. A <picture> swaps to the cream-on-dark variant
// automatically through prefers-color-scheme, so both themes work without JS.
export default function Logo({ variant = "full", size = 32, className = "", alt = "Notemind" }) {
  const asset = VARIANTS[variant] || VARIANTS.full;

  return (
    <picture className={`logo${className ? ` ${className}` : ""}`}>
      <source media="(prefers-color-scheme: dark)" srcSet={asset.dark} />
      <img
        src={asset.light}
        alt={alt}
        width={asset.width}
        height={asset.height}
        style={{ height: size, width: "auto" }}
        draggable="false"
      />
    </picture>
  );
}
