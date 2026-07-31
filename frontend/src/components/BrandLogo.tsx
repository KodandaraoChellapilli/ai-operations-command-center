import { Link } from "react-router-dom";
import logo from "../assets/logos/corebuildai-logo.svg";

type BrandLogoProps = {
  href?: string;
  compact?: boolean;
};

export function BrandLogo({ href = "/", compact = false }: BrandLogoProps) {
  return (
    <Link className="inline-flex items-center" to={href} aria-label="CoreBuild AI home">
      <img
        src={logo}
        alt="CoreBuild AI logo"
        className={compact ? "h-9 w-auto" : "h-11 w-auto"}
        loading="eager"
      />
    </Link>
  );
}
