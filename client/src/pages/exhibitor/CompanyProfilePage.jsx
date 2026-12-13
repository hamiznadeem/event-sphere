import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiBriefcase } from "react-icons/fi";
import PageMeta from "../../components/common/PageMeta.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import Alert from "../../components/common/Alert.jsx";
import Button from "../../components/common/Button.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import FileUpload from "../../components/common/FileUpload.jsx";
import Loader from "../../components/common/Loader.jsx";
import Tabs from "../../components/common/Tabs.jsx";
import CompanyForm from "../../components/exhibitor/company/CompanyForm.jsx";
import DocumentsPanel from "../../components/exhibitor/records/DocumentsPanel.jsx";
import ProductsPanel from "../../components/exhibitor/records/ProductsPanel.jsx";
import StaffPanel from "../../components/exhibitor/records/StaffPanel.jsx";
import { getApiError } from "../../services/api.js";
import {
  companyLogoUrl,
  getCompanyProfile,
  removeCompanyLogo,
  uploadCompanyLogo,
} from "../../services/exhibitorCompanyService.js";

const sections = [
  { value: "company", label: "Company", panelId: "company-panel" },
  { value: "documents", label: "Documents", panelId: "documents-panel" },
  { value: "products", label: "Products", panelId: "products-panel" },
  { value: "staff", label: "Staff", panelId: "staff-panel" },
];
const logoTypes = ["image/jpeg", "image/png", "image/webp"];

export default function CompanyProfilePage() {
  const [params, setParams] = useSearchParams();
  const tab = sections.some((item) => item.value === params.get("tab"))
    ? params.get("tab")
    : "company";
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [editing, setEditing] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [logoError, setLogoError] = useState("");
  const [logoBusy, setLogoBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    getCompanyProfile()
      .then((value) => {
        if (active) {
          setProfile(value);
          setError("");
        }
      })
      .catch((failure) => {
        if (!active) return;
        if (failure.response?.status === 404) {
          setProfile(null);
          setError("");
        } else setError(getApiError(failure).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refresh]);

  async function refreshProfile(message) {
    setProfile(await getCompanyProfile());
    setFeedback(message);
  }

  async function handleLogoUpload() {
    if (!logoFile) {
      setLogoError("Choose a logo image first.");
      return;
    }
    setLogoBusy(true);
    setLogoError("");
    setFeedback("");
    try {
      await uploadCompanyLogo(logoFile);
      await refreshProfile("Company logo updated.");
      setLogoFile(null);
    } catch (failure) {
      setLogoError(getApiError(failure).message);
    } finally {
      setLogoBusy(false);
    }
  }

  async function handleLogoRemove() {
    setLogoBusy(true);
    setLogoError("");
    setFeedback("");
    try {
      await removeCompanyLogo();
      await refreshProfile("Company logo removed.");
      setConfirmRemove(false);
    } catch (failure) {
      setLogoError(getApiError(failure).message);
    } finally {
      setLogoBusy(false);
    }
  }

  function chooseLogo(file, sizeError) {
    const errorMessage =
      sizeError ||
      (!logoTypes.includes(file.type)
        ? "Choose a JPEG, PNG or WebP image."
        : "");
    setLogoFile(errorMessage ? null : file);
    setLogoError(errorMessage);
  }

  return (
    <div className="space-y-4 wrap-anywhere">
      <PageMeta
        title="Company Profile"
        description="Manage your company profile and exhibitor records."
      />
      <PageHeader
        title="Company profile"
        description="Keep your company details, documents and team ready for Expo applications."
      />
      {loading ? (
        <Loader label="Loading company profile" />
      ) : error ? (
        <ErrorState
          title="Company unavailable"
          message={error}
          onRetry={() => {
            setLoading(true);
            setRefresh((value) => value + 1);
          }}
        />
      ) : !profile ? (
        <CompanyForm
          onSaved={async () => {
            try {
              await refreshProfile("Company profile created.");
            } catch (failure) {
              setError(getApiError(failure).message);
            }
          }}
        />
      ) : (
        <>
          {feedback && (
            <Alert tone="success" dynamic>
              {feedback}
            </Alert>
          )}
          <Tabs
            pills
            items={sections}
            value={tab}
            onChange={(value) =>
              setParams(value === "company" ? {} : { tab: value })
            }
            label="Company profile sections"
          />
          <div
            role="tabpanel"
            id={`${tab}-panel`}
            aria-label={sections.find((item) => item.value === tab)?.label}
          >
            {tab === "company" &&
              (editing ? (
                <CompanyForm
                  profile={profile}
                  onSaved={async () => {
                    try {
                      await refreshProfile("Company profile updated.");
                      setEditing(false);
                    } catch (failure) {
                      setError(getApiError(failure).message);
                    }
                  }}
                  onCancel={() => setEditing(false)}
                />
              ) : (
                <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
                  <section className="rounded-[28px] bg-surface p-5 sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-center gap-4">
                        {profile.logo ? (
                          <img
                            src={companyLogoUrl(profile.logo)}
                            alt={`${profile.companyName} logo`}
                            className="size-16 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
                            <FiBriefcase size={28} aria-hidden="true" />
                          </span>
                        )}
                        <div>
                          <h2 className="text-2xl font-semibold">
                            {profile.companyName}
                          </h2>
                          <p className="text-sm text-ink-secondary">
                            {profile.industry} · {profile.city},{" "}
                            {profile.country}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setFeedback("");
                          setEditing(true);
                        }}
                      >
                        Edit company
                      </Button>
                    </div>
                    <p className="mt-6 whitespace-pre-wrap text-ink-secondary">
                      {profile.companyDescription}
                    </p>
                    <dl className="mt-6 grid gap-4 border-t border-line pt-5 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-semibold text-ink-secondary">
                          Business email
                        </dt>
                        <dd className="mt-1 font-medium">
                          {profile.businessEmail}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-ink-secondary">
                          Business phone
                        </dt>
                        <dd className="mt-1 font-medium">
                          {profile.businessPhone}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-semibold text-ink-secondary">
                          Address
                        </dt>
                        <dd className="mt-1 font-medium">{profile.address}</dd>
                      </div>
                      {profile.website && (
                        <div>
                          <dt className="text-xs font-semibold text-ink-secondary">
                            Website
                          </dt>
                          <dd className="mt-1 break-all font-medium">
                            <a
                              href={profile.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-link"
                            >
                              {profile.website}
                            </a>
                          </dd>
                        </div>
                      )}
                    </dl>
                  </section>
                  <section className="space-y-4 rounded-[28px] bg-surface p-5 sm:p-7">
                    <div>
                      <h2 className="text-xl font-semibold">Company logo</h2>
                      <p className="mt-1 text-sm text-ink-secondary">
                        JPEG, PNG or WebP, up to 2 MB.
                      </p>
                    </div>
                    {logoError && (
                      <Alert tone="error" dynamic>
                        {logoError}
                      </Alert>
                    )}
                    <FileUpload
                      label={profile.logo ? "Replace logo" : "Upload logo"}
                      accept="image/jpeg,image/png,image/webp"
                      maxBytes={2 * 1024 * 1024}
                      onChange={chooseLogo}
                      error={logoError}
                      disabled={logoBusy}
                    />
                    <div className="flex flex-wrap gap-3">
                      <Button
                        onClick={handleLogoUpload}
                        disabled={!logoFile}
                        loading={logoBusy}
                      >
                        {profile.logo ? "Replace logo" : "Upload logo"}
                      </Button>
                      {profile.logo && (
                        <Button
                          variant="outline"
                          onClick={() => setConfirmRemove(true)}
                          disabled={logoBusy}
                        >
                          Remove logo
                        </Button>
                      )}
                    </div>
                  </section>
                </div>
              ))}
            {tab === "documents" && <DocumentsPanel />}
            {tab === "products" && <ProductsPanel />}
            {tab === "staff" && <StaffPanel />}
          </div>
          <ConfirmDialog
            open={confirmRemove}
            title="Remove company logo?"
            description="The current logo will be removed from your company profile."
            confirmLabel="Remove logo"
            destructive
            pending={logoBusy}
            onConfirm={handleLogoRemove}
            onCancel={() => setConfirmRemove(false)}
          />
        </>
      )}
    </div>
  );
}
