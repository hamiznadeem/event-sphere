import { Link } from "react-router-dom";
import workshop from "../../assets/images/expos/workshop.webp";
import {
  FiArrowRight,
  FiArrowUpRight,
  FiMessageSquare,
  FiLock,
  FiShield,
  FiInbox,
} from "react-icons/fi";
import PageMeta from "../../components/common/PageMeta.jsx";
import Loader from "../../components/common/Loader.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import TicketForm from "../../components/shared/participantHelp/TicketForm.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

function ContactOptions({ auth }) {
  if (auth?.isInitializing) return <Loader label="Checking your account" />;
  if (auth?.error) {
    return (
      <ErrorState
        title="Session unavailable"
        message={auth.error}
        onRetry={auth.refreshUser}
      />
    );
  }

  const role = auth?.user?.role;
  if (role === "attendee" || role === "exhibitor") {
    return <TicketForm contact key={auth.user.id} role={role} />;
  }

  const admin = role === "admin";
  return (
    <section className="space-y-5">
      <p className="text-ink-secondary">
        {admin
          ? "Review questions from attendees and exhibitors and reply to their tickets."
          : "Sign in as an attendee or exhibitor to send your question and read replies in your account."}
      </p>
      <Link
        to={admin ? "/admin/support" : "/login"}
        state={admin ? undefined : { publicReturnTo: "/contact" }}
        className="inline-flex min-h-[50px] w-full items-center justify-center gap-3 rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90"
      >
        {admin ? "Open support inbox" : "Sign in to contact us"}
        <FiArrowRight size={18} aria-hidden="true" />
      </Link>
      {!admin && (
        <p className="text-sm text-ink-secondary">
          New to EventSphere?{" "}
          <Link className="inline-link" to="/register">
            Create an account
          </Link>
        </p>
      )}
    </section>
  );
}

function HelpLink({ to, icon: Icon, tone, children }) {
  return (
    <Link
      to={to}
      className="group flex min-h-12 items-center gap-3 rounded-full text-sm font-semibold"
    >
      <span
        className="grid size-10 shrink-0 place-items-center rounded-full text-[var(--tile-text)]"
        style={{ backgroundColor: "var(--tile-" + tone + ")" }}
      >
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="group-hover:text-accent">{children}</span>
      <FiArrowUpRight
        aria-hidden="true"
        size={18}
        className="ml-auto mr-2 text-ink-secondary"
      />
    </Link>
  );
}

export default function ContactPage() {
  const auth = useAuth();
  const role = auth?.user?.role;
  const participant = role === "attendee" || role === "exhibitor";
  return (
    <div className="mx-auto grid max-w-[1080px] items-center gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-12 xl:gap-20">
      <PageMeta
        title="Contact us"
        description="Get help with EventSphere accounts, Expo registration and booth requests."
      />
      <div className="min-w-0 space-y-6">
        <div className="flex items-center gap-3 text-sm font-semibold">
          <span className="grid size-11 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
            <FiMessageSquare aria-hidden="true" size={20} />
          </span>
          EventSphere support
        </div>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-[44px]">
          Contact us
        </h1>
        {participant ? (
          <p className="max-w-md text-ink-secondary">
            Tell us what happened and which Expo, session or booth your question
            is about. You can follow the conversation in your tickets.
          </p>
        ) : (
          <ContactOptions auth={auth} />
        )}
        <nav
          aria-label="Support resources"
          className="space-y-1 border-t border-line pt-4"
        >
          {participant && (
            <HelpLink to={`/${role}/support`} icon={FiInbox} tone="blue">
              View my tickets and replies
            </HelpLink>
          )}
          {!role && (
            <HelpLink to="/forgot-password" icon={FiLock} tone="blue">
              Forgot your password?
            </HelpLink>
          )}
          <HelpLink to="/privacy" icon={FiShield} tone="lavender">
            Privacy and account data
          </HelpLink>
        </nav>
      </div>
      {participant ? (
        <ContactOptions auth={auth} />
      ) : (
        <img
          src={workshop}
          alt=""
          className="hidden h-full max-h-[540px] min-h-0 w-full rounded-[32px] object-cover lg:block"
        />
      )}
    </div>
  );
}
