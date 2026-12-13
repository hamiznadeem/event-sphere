import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PageMeta from "../../components/common/PageMeta.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import Tabs from "../../components/common/Tabs.jsx";
import AdminOverview from "../../components/dashboard/AdminOverview.jsx";
import UserManagementSection from "../../components/user/UserManagementSection.jsx";
import { fetchAdminDashboard } from "../../services/adminCatalog.js";
import { getApiError } from "../../services/api.js";
export default function AdminDashboardPage() {
  const [params, setParams] = useSearchParams();
  const [revision, setRevision] = useState(0);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const view = params.get("view") === "users" ? "users" : "overview";
  useEffect(() => {
    if (view !== "overview") return;
    let active = true;
    fetchAdminDashboard()
      .then((value) => {
        if (active) {
          setDashboard(value);
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [view, revision]);
  function changeView(value) {
    setParams(value === "users" ? { view: "users" } : {});
  }
  return (
    <div className="space-y-6">
      <PageMeta
        title="Administrator Workspace"
        description="Administrator overview and user management."
      />
      <PageHeader
        title="Administrator workspace"
        action={
          <Tabs
            pills
            label="Administrator workspace sections"
            value={view}
            onChange={changeView}
            items={[
              {
                value: "overview",
                label: "Overview",
                panelId: "admin-overview",
              },
              { value: "users", label: "Users", panelId: "admin-users" },
            ]}
          />
        }
      />
      <div
        id={`admin-${view}`}
        role="tabpanel"
        aria-label={view === "users" ? "Users" : "Overview"}
      >
        {view === "overview" ? (
          <AdminOverview
            onReviewed={() => setRevision((value) => value + 1)}
            data={dashboard}
            isLoading={loading}
            error={error}
          />
        ) : (
          <UserManagementSection />
        )}
      </div>
    </div>
  );
}
