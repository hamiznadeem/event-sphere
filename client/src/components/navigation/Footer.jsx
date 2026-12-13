import Brand from "../common/Brand.jsx";
import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-ink-secondary sm:px-6">
        <span className="inline-flex items-center gap-2">
          <Brand /> © {new Date().getFullYear()}
        </span>
        <nav
          aria-label="Footer navigation"
          className="flex flex-wrap gap-x-5 gap-y-2"
        >
          <Link to="/expos" className="hover:text-accent">
            Explore expos
          </Link>
          <Link to="/contact" className="hover:text-accent">
            Contact us
          </Link>
          <Link to="/privacy" className="hover:text-accent">
            Privacy
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export default Footer;
