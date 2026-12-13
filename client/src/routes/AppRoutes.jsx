import { FiLock, FiCompass, FiArrowRight } from "react-icons/fi";
import { lazy, Suspense } from "react";
import Loader from "../components/common/Loader.jsx";
import AdminDashboardPage from "../pages/admin/AdminDashboardPage.jsx";
import ExpoAnalyticsPage from "../pages/admin/ExpoAnalyticsPage.jsx";
import {
  ManageFeedbackPage,
  FeedbackReviewPage,
  ManageSupportPage,
  SupportTicketPage,
} from "../pages/admin/ModerationPages.jsx";
const ExpoListPage = lazy(() => import("../pages/admin/ExpoListPage.jsx"));
const ExpoCreatePage = lazy(() => import("../pages/admin/ExpoCreatePage.jsx"));
const ExpoDetailPage = lazy(() => import("../pages/admin/ExpoDetailPage.jsx"));
const ExpoEditPage = lazy(() => import("../pages/admin/ExpoEditPage.jsx"));
const ApplicationsPage = lazy(
  () => import("../pages/admin/ApplicationsPage.jsx"),
);
const ApplicationReviewPage = lazy(
  () => import("../pages/admin/ApplicationReviewPage.jsx"),
);
const FloorPlansPage = lazy(() => import("../pages/admin/FloorPlansPage.jsx"));
const FloorPlanEditorPage = lazy(
  () => import("../pages/admin/FloorPlanEditorPage.jsx"),
);
const SchedulePage = lazy(() => import("../pages/admin/SchedulePage.jsx"));
const SessionCreatePage = lazy(
  () => import("../pages/admin/SessionCreatePage.jsx"),
);
const SessionEditPage = lazy(
  () => import("../pages/admin/SessionEditPage.jsx"),
);
const ExhibitorDashboardPage = lazy(
  () => import("../pages/exhibitor/ExhibitorDashboardPage.jsx"),
);
const CompanyProfilePage = lazy(
  () => import("../pages/exhibitor/CompanyProfilePage.jsx"),
);
const MyApplicationsPage = lazy(
  () => import("../pages/exhibitor/MyApplicationsPage.jsx"),
);
const ExpoApplicationPage = lazy(
  () => import("../pages/exhibitor/ExpoApplicationPage.jsx"),
);
const MyBoothsPage = lazy(() => import("../pages/exhibitor/MyBoothsPage.jsx"));
const BoothRequestPage = lazy(
  () => import("../pages/exhibitor/BoothRequestPage.jsx"),
);
const AttendeeDashboardPage = lazy(
  () => import("../pages/attendee/AttendeeDashboardPage.jsx"),
);
const MyRegistrationsPage = lazy(
  () => import("../pages/attendee/MyRegistrationsPage.jsx"),
);
const PersonalSchedulePage = lazy(
  () => import("../pages/attendee/PersonalSchedulePage.jsx"),
);
const AccountPage = lazy(() => import("../pages/shared/AccountPage.jsx"));
const NotificationsPage = lazy(
  () => import("../pages/shared/NotificationsPage.jsx"),
);
const MessagesPage = lazy(() => import("../pages/shared/MessagesPage.jsx"));
const FeedbackPage = lazy(() => import("../pages/shared/FeedbackPage.jsx"));
const FeedbackDetailPage = lazy(
  () => import("../pages/shared/FeedbackDetailPage.jsx"),
);
const SupportPage = lazy(() => import("../pages/shared/SupportPage.jsx"));
const SupportDetailPage = lazy(
  () => import("../pages/shared/SupportDetailPage.jsx"),
);
import AdminLayout from "../layouts/AdminLayout.jsx";
import ProtectedRoute from "../components/auth/ProtectedRoute.jsx";
import ExhibitorLayout from "../layouts/ExhibitorLayout.jsx";
import AttendeeLayout from "../layouts/AttendeeLayout.jsx";
import AuthLayout from "../layouts/AuthLayout.jsx";
import { ROUTES } from "../constants/routes.js";
import LoginPage from "../pages/auth/LoginPage.jsx";
import RegisterPage from "../pages/auth/RegisterPage.jsx";
import ForgotPasswordPage from "../pages/auth/ForgotPasswordPage.jsx";
import ResetPasswordPage from "../pages/auth/ResetPasswordPage.jsx";
import { Route, Routes, Link } from "react-router-dom";
import PublicLayout from "../layouts/PublicLayout.jsx";
import HomePage from "../pages/public/HomePage.jsx";
import ExposPage from "../pages/public/ExposPage.jsx";
import ExpoDetailsPage from "../pages/public/ExpoDetailsPage.jsx";
import ExpoExhibitorsPage from "../pages/public/ExpoExhibitorsPage.jsx";
import ExhibitorDetailsPage from "../pages/public/ExhibitorDetailsPage.jsx";
import ExpoFloorPlanPage from "../pages/public/ExpoFloorPlanPage.jsx";
import ExpoSchedulePage from "../pages/public/ExpoSchedulePage.jsx";
import SessionDetailsPage from "../pages/public/SessionDetailsPage.jsx";
const ContactPage = lazy(() => import("../pages/public/ContactPage.jsx"));
import PrivacyPage from "../pages/public/PrivacyPage.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import PageMeta from "../components/common/PageMeta.jsx";
function AccountLayout() {
  const { user } = useAuth();
  const Layout = {
    admin: AdminLayout,
    exhibitor: ExhibitorLayout,
    attendee: AttendeeLayout,
  }[user.role];
  return <Layout />;
}

function RouteNotice({ forbidden = false }) {
  const { user } = useAuth() || {};
  const title = forbidden ? "Access denied" : "Page Not Found";
  const description = forbidden
    ? "Your account does not have access to this area."
    : "Check the link or return to the EventSphere home page.";
  const home = user ? "/" + user.role : "/login";
  const Icon = forbidden ? FiLock : FiCompass;
  return (
    <section className="mx-auto flex min-h-[55dvh] max-w-2xl flex-col items-center justify-center rounded-[32px] bg-surface px-5 py-12 text-center">
      <PageMeta
        title={forbidden ? title : "Page not found"}
        description={description}
      />
      <div className="flex items-center gap-1.5 text-5xl font-bold tracking-tight sm:text-7xl">
        <span className="sr-only">Error {forbidden ? "403" : "404"}</span>
        <span aria-hidden="true">4</span>
        <span
          className={`grid size-14 place-items-center rounded-full text-[var(--tile-text)] sm:size-20 ${forbidden ? "bg-[var(--tile-lavender)]" : "bg-[var(--tile-mint)]"}`}
        >
          <Icon aria-hidden="true" className="size-7 sm:size-10" />
        </span>
        <span aria-hidden="true">{forbidden ? "3" : "4"}</span>
      </div>
      <h1 className="mt-6 text-3xl font-bold tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="mt-3 max-w-sm text-ink-secondary">{description}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90"
          to={forbidden ? home : "/"}
        >
          {forbidden
            ? user
              ? "Return to my workspace"
              : "Sign in"
            : "Back to home"}{" "}
          <FiArrowRight aria-hidden="true" />
        </Link>
        <Link
          className="inline-flex min-h-11 items-center rounded-full bg-surface-soft px-5 text-sm font-semibold hover:bg-hover"
          to="/expos"
        >
          Explore Expos
        </Link>
      </div>
    </section>
  );
}
export default function AppRoutes() {
  return (
    <Suspense fallback={<Loader label="Loading page" />}>
      <Routes>
        <Route element={<ProtectedRoute roles={["admin"]} />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin/messages" element={<MessagesPage />} />
            <Route
              path="/admin/messages/:conversationId"
              element={<MessagesPage />}
            />
            <Route
              path="/admin/notifications"
              element={<NotificationsPage />}
            />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/admin/expos" element={<ExpoListPage />} />
            <Route path="/admin/expos/new" element={<ExpoCreatePage />} />
            <Route path="/admin/expos/:expoId" element={<ExpoDetailPage />} />
            <Route
              path="/admin/expos/:expoId/edit"
              element={<ExpoEditPage />}
            />
            <Route
              path="/admin/expos/:expoId/applications"
              element={<ApplicationsPage />}
            />
            <Route
              path="/admin/expos/:expoId/applications/:applicationId"
              element={<ApplicationReviewPage />}
            />
            <Route
              path="/admin/expos/:expoId/floor-plans"
              element={<FloorPlansPage />}
            />
            <Route
              path="/admin/expos/:expoId/floor-plans/:floorPlanId"
              element={<FloorPlanEditorPage />}
            />
            <Route
              path="/admin/expos/:expoId/schedule"
              element={<SchedulePage />}
            />
            <Route
              path="/admin/expos/:expoId/schedule/new"
              element={<SessionCreatePage />}
            />
            <Route
              path="/admin/expos/:expoId/schedule/:sessionId/edit"
              element={<SessionEditPage />}
            />
            <Route
              path="/admin/expos/:expoId/analytics"
              element={<ExpoAnalyticsPage />}
            />
            <Route path="/admin/feedback" element={<ManageFeedbackPage />} />
            <Route
              path="/admin/feedback/:feedbackId"
              element={<FeedbackReviewPage />}
            />
            <Route path="/admin/support" element={<ManageSupportPage />} />
            <Route
              path="/admin/support/:ticketId"
              element={<SupportTicketPage />}
            />
          </Route>
        </Route>
        <Route element={<ProtectedRoute roles={["exhibitor"]} />}>
          <Route element={<ExhibitorLayout />}>
            <Route path="/exhibitor/messages" element={<MessagesPage />} />
            <Route
              path="/exhibitor/messages/:conversationId"
              element={<MessagesPage />}
            />
            <Route
              path="/exhibitor/notifications"
              element={<NotificationsPage />}
            />
            <Route path="/exhibitor/feedback" element={<FeedbackPage />} />
            <Route
              path="/exhibitor/feedback/:feedbackId"
              element={<FeedbackDetailPage />}
            />
            <Route path="/exhibitor/support" element={<SupportPage />} />
            <Route
              path="/exhibitor/support/:ticketId"
              element={<SupportDetailPage />}
            />
            <Route path="/exhibitor" element={<ExhibitorDashboardPage />} />
            <Route path="/exhibitor/profile" element={<CompanyProfilePage />} />
            <Route
              path="/exhibitor/applications"
              element={<MyApplicationsPage />}
            />
            <Route
              path="/exhibitor/applications/:expoId"
              element={<ExpoApplicationPage />}
            />
            <Route path="/exhibitor/booths" element={<MyBoothsPage />} />
            <Route
              path="/exhibitor/booths/:expoId/:boothId"
              element={<BoothRequestPage />}
            />
          </Route>
        </Route>
        <Route element={<ProtectedRoute roles={["attendee"]} />}>
          <Route element={<AttendeeLayout />}>
            <Route path="/attendee/messages" element={<MessagesPage />} />
            <Route
              path="/attendee/messages/:conversationId"
              element={<MessagesPage />}
            />
            <Route
              path="/attendee/notifications"
              element={<NotificationsPage />}
            />
            <Route path="/attendee/feedback" element={<FeedbackPage />} />
            <Route
              path="/attendee/feedback/:feedbackId"
              element={<FeedbackDetailPage />}
            />
            <Route path="/attendee/support" element={<SupportPage />} />
            <Route
              path="/attendee/support/:ticketId"
              element={<SupportDetailPage />}
            />
            <Route path="/attendee" element={<AttendeeDashboardPage />} />
            <Route
              path="/attendee/registrations"
              element={<MyRegistrationsPage />}
            />
            <Route
              path="/attendee/schedule"
              element={<PersonalSchedulePage />}
            />
          </Route>
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route element={<AccountLayout />}>
            <Route path="/account" element={<AccountPage />} />
          </Route>
        </Route>
        <Route element={<AuthLayout />}>
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
          <Route path={ROUTES.REGISTER} element={<RegisterPage />} />
          <Route
            path={ROUTES.FORGOT_PASSWORD}
            element={<ForgotPasswordPage />}
          />
          <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />
        </Route>
        <Route element={<PublicLayout />}>
          <Route index element={<HomePage />} />
          <Route path="expos" element={<ExposPage />} />
          <Route path="expos/:expoId" element={<ExpoDetailsPage />} />
          <Route
            path="expos/:expoId/exhibitors"
            element={<ExpoExhibitorsPage />}
          />
          <Route
            path="expos/:expoId/exhibitors/:exhibitorId"
            element={<ExhibitorDetailsPage />}
          />
          <Route
            path="expos/:expoId/floor-plan"
            element={<ExpoFloorPlanPage />}
          />
          <Route path="expos/:expoId/schedule" element={<ExpoSchedulePage />} />
          <Route
            path="expos/:expoId/schedule/:sessionId"
            element={<SessionDetailsPage />}
          />
          <Route path="contact" element={<ContactPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="forbidden" element={<RouteNotice forbidden />} />
          <Route path="*" element={<RouteNotice />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
