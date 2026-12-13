import { useSearchParams } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Tabs from "../../components/common/Tabs.jsx";
import ProfilePanel from "../../components/shared/account/ProfilePanel.jsx";
import PasswordPanel from "../../components/shared/account/PasswordPanel.jsx";
import NotificationPreferencesPanel from "../../components/shared/account/NotificationPreferencesPanel.jsx";
import PrivacyPanel from "../../components/shared/account/PrivacyPanel.jsx";
import { useAuth } from "../../context/AuthContext.jsx";

const sections = [
  { value: "profile", label: "Profile", panelId: "account-profile" },
  { value: "security", label: "Security", panelId: "account-security" },
  {
    value: "preferences",
    label: "Notifications",
    panelId: "account-preferences",
  },
  { value: "privacy", label: "Privacy", panelId: "account-privacy" },
];

export default function AccountPage() {
  const { user, updateProfileUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const items = sections.filter(
    ({ value }) => value !== "privacy" || user.role === "attendee",
  );
  const current =
    items.find(({ value }) => value === searchParams.get("section")) ||
    items[0];
  const { value, panelId, label } = current;

  return (
    <div className="mx-auto min-w-0 max-w-[1120px] space-y-5 wrap-anywhere">
      <PageMeta
        title="Account settings"
        description="Manage your EventSphere account."
      />
      <PageHeader
        title="Account settings"
        action={
          <Tabs
            pills
            items={items}
            value={value}
            label="Account sections"
            onChange={(section) =>
              setSearchParams(section === "profile" ? {} : { section })
            }
          />
        }
      />
      <div key={user.id} id={panelId} role="tabpanel" aria-label={label}>
        {value === "profile" && (
          <ProfilePanel userId={user.id} onProfileChange={updateProfileUser} />
        )}
        {value === "security" && <PasswordPanel />}
        {value === "preferences" && <NotificationPreferencesPanel />}
        {value === "privacy" && <PrivacyPanel />}
      </div>
    </div>
  );
}
