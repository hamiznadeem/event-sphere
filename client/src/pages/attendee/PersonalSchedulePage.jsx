import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FiCalendar } from "react-icons/fi";
import BookmarksPanel from "../../components/attendee/bookmark/BookmarksPanel.jsx";
import SchedulePanel from "../../components/attendee/schedule/SchedulePanel.jsx";
import SessionHistoryPanel from "../../components/attendee/schedule/SessionHistoryPanel.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Tabs from "../../components/common/Tabs.jsx";
import { listMyEventRegistrations } from "../../services/attendeeRegistrationService.js";

const sections = [
  { value: "schedule", label: "My schedule", panelId: "attendee-schedule" },
  {
    value: "registrations",
    label: "Session registrations",
    panelId: "attendee-registrations",
  },
  { value: "bookmarks", label: "Bookmarks", panelId: "attendee-bookmarks" },
];

export default function PersonalSchedulePage() {
  const [params, setParams] = useSearchParams();
  const view =
    sections.find((item) => item.value === params.get("tab"))?.value ||
    "schedule";
  const [expos, setExpos] = useState([]);

  useEffect(() => {
    let active = true;
    listMyEventRegistrations({ status: "registered", limit: 100 })
      .then((value) => {
        if (!active) return;
        const choices = new Map();
        for (const registration of value.registrations || []) {
          if (registration.expo && registration.expoDetails?.title)
            choices.set(registration.expo, {
              value: registration.expo,
              label: registration.expoDetails.title,
            });
        }
        setExpos([...choices.values()]);
      })
      .catch(() => {
        // Filter choices are optional; each section reports its own request error.
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <PageMeta
        title="My schedule and bookmarks"
        description="Your registered sessions and saved Expo content."
      />
      <PageHeader
        title="My schedule"
        action={
          <Link
            to="/attendee/registrations"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 text-sm font-semibold hover:bg-hover"
          >
            <FiCalendar aria-hidden="true" />
            My registrations
          </Link>
        }
        description="Plan your Expo visits and keep useful sessions close."
      />
      <Tabs
        pills
        items={sections}
        value={view}
        onChange={(value) =>
          setParams(value === "schedule" ? {} : { tab: value })
        }
        label="Schedule and saved content sections"
      />
      <div
        id={`attendee-${view}`}
        role="tabpanel"
        aria-label={sections.find((item) => item.value === view)?.label}
      >
        {view === "schedule" ? (
          <SchedulePanel expos={expos} />
        ) : view === "registrations" ? (
          <SessionHistoryPanel expos={expos} />
        ) : (
          <BookmarksPanel expos={expos} />
        )}
      </div>
    </div>
  );
}
