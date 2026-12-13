import PageMeta from "../../components/common/PageMeta.jsx";
import { useState } from "react";
import {
  FiArrowUpRight,
  FiBarChart2,
  FiBriefcase,
  FiChevronDown,
  FiFileText,
  FiInfo,
  FiLock,
  FiMessageSquare,
  FiMonitor,
  FiShield,
  FiUser,
} from "react-icons/fi";
import { Link } from "react-router-dom";
const sections = [
  [
    "About EventSphere",
    FiInfo,
    "mint",
    "EventSphere is an academic project. The public catalogue displays information shared by Expo organizers. Signed-in attendees can register for eligible Expos and sessions. This draft notice needs owner review before public production deployment.",
  ],
  [
    "Account and participation information",
    FiUser,
    "blue",
    "EventSphere uses account profiles, Expo and session registrations, bookmarks and participation history to provide its services. Expo registration records your phone, purpose of visit, acceptance time and any organization or profession you supply. You and the Expo organizer can see these visit details. Your confirmation email includes a private pass number and a link to your ticket. The QR code contains the pass number. The organizer scans it to record your check-in time. Camera and QR image processing happens on the scanning device. People can create attendee or exhibitor accounts. Administrator accounts are provisioned separately.",
  ],
  [
    "Public and private exhibitor information",
    FiBriefcase,
    "lavender",
    "Public company profiles may include company descriptions, products, websites and eligible booth allocations. Business documents, private staff contacts, account details and application review notes are not part of these public pages.",
  ],
  [
    "Communication and notifications",
    FiMessageSquare,
    "lime",
    "EventSphere stores conversations between eligible participants and the notifications sent to their accounts. Signed-in users can manage notification preferences in their account.",
  ],
  [
    "Optional analytics consent",
    FiBarChart2,
    "peach",
    "Registered attendees can opt in to digital booth-view analytics. Selecting a booth to view its details can then record one eligible view per attendee, booth and UTC day. EventSphere keeps these online view records for 90 days and deletes your records when you withdraw consent. These records do not measure physical visits.",
  ],
  [
    "Theme storage and authentication cookies",
    FiMonitor,
    "blue",
    "The browser remembers your light, dark or system theme preference. Signing in uses an HttpOnly session cookie. Hosting and deployed cookie settings still require verification.",
  ],
  [
    "Security and operational limits",
    FiLock,
    "mint",
    "Server-side validation, authorization and private-resource restrictions protect backend access. Client-side visibility is not a security boundary. Hosting, operational retention, privacy request procedures, contact details and applicable legal requirements require owner decisions and verification. No regulatory certification or complete legal compliance is claimed.",
  ],
];
export default function PrivacyPage() {
  const [expanded, setExpanded] = useState([0]);
  const allOpen = expanded.length === sections.length;
  function toggle(index) {
    setExpanded((current) =>
      current.includes(index)
        ? current.filter((item) => item !== index)
        : [...current, index],
    );
  }
  return (
    <article className="mx-auto grid max-w-[1080px] items-start gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.4fr)] lg:gap-12 xl:gap-16">
      <PageMeta
        title="Privacy policy"
        description="Draft privacy information and account choices for EventSphere."
      />
      <div className="min-w-0 space-y-5 lg:sticky lg:top-8">
        <div className="flex items-center gap-3 text-sm font-semibold">
          <span className="grid size-11 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
            <FiShield size={21} aria-hidden="true" />
          </span>
          Information &amp; choices
        </div>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-[44px]">
          Privacy policy
        </h1>
        <p className="max-w-md leading-relaxed text-ink-secondary">
          Learn what EventSphere stores, what other people can see and how to
          manage your privacy settings.
        </p>
        <aside className="flex items-start gap-3 rounded-3xl bg-surface p-5 text-sm">
          <FiFileText
            aria-hidden="true"
            className="mt-0.5 shrink-0"
            size={18}
          />
          <div>
            <p className="font-semibold">Draft — owner review required</p>
            <p className="mt-1.5 leading-relaxed text-ink-secondary">
              This project-specific notice is not approved for production
              publication.
            </p>
          </div>
        </aside>
        <Link
          to="/contact"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90"
        >
          Contact us <FiArrowUpRight size={17} aria-hidden="true" />
        </Link>
      </div>
      <div className="min-w-0 rounded-[28px] bg-surface px-4 py-2 sm:rounded-[32px] sm:px-7 sm:py-3">
        <div className="flex items-center justify-between gap-2 border-b border-line py-2">
          <p className="text-lg font-semibold tracking-tight">Privacy topics</p>
          <button
            type="button"
            onClick={() =>
              setExpanded(allOpen ? [] : sections.map((_, index) => index))
            }
            className="min-h-11 shrink-0 cursor-pointer rounded-full bg-app px-4 text-sm font-semibold hover:bg-hover"
          >
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
        </div>
        {sections.map(([title, Icon, tone, text], index) => {
          const open = expanded.includes(index);
          const id = "privacy-topic-" + index;
          return (
            <section key={title} className="border-b border-line last:border-0">
              <h2>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={id}
                  onClick={() => toggle(index)}
                  className="group flex w-full cursor-pointer items-center gap-3 rounded-xl py-4 text-left text-sm font-semibold tracking-tight sm:gap-4 sm:text-base"
                >
                  <span
                    className="grid size-10 shrink-0 place-items-center rounded-full text-[var(--tile-text)] sm:size-11"
                    style={{ backgroundColor: "var(--tile-" + tone + ")" }}
                  >
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <span className="flex-1">{title}</span>
                  <FiChevronDown
                    aria-hidden="true"
                    size={18}
                    className={`shrink-0 text-ink-secondary group-hover:text-ink motion-safe:transition-transform ${open ? "rotate-180" : ""}`}
                  />
                </button>
              </h2>
              <div
                id={id}
                hidden={!open}
                className="pb-5 text-sm leading-6 text-ink-secondary sm:pr-6 sm:pl-[60px] sm:text-[15px]"
              >
                <p>{text}</p>
                {title === "Optional analytics consent" && (
                  <Link
                    to="/account?section=privacy"
                    className="action-link mt-3"
                  >
                    Manage analytics consent in your account
                  </Link>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </article>
  );
}
