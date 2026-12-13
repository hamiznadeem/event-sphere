import { cleanPhone, isValidPhone } from "../../../utils/phone.js";
import {
  FiUser,
  FiPhone,
  FiMail,
  FiShield,
  FiCamera,
  FiCheck,
} from "react-icons/fi";
import { useEffect, useRef, useState } from "react";
import Alert from "../../common/Alert.jsx";
import Avatar from "../../common/Avatar.jsx";
import Button from "../../common/Button.jsx";
import ConfirmDialog from "../../common/ConfirmDialog.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import FileUpload from "../../common/FileUpload.jsx";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";
import Loader from "../../common/Loader.jsx";
import {
  focusFirstError,
  validateName,
} from "../../../utils/authValidation.js";
import { getApiError } from "../../../services/api.js";
import {
  fetchProfile,
  profileImageUrl,
  removeProfilePicture,
  saveProfile,
  uploadProfilePicture,
} from "../../../services/accountService.js";

const pictureTypes = ["image/jpeg", "image/png", "image/webp"];
const maxPictureBytes = 2 * 1024 * 1024;

export default function ProfilePanel({ userId, onProfileChange }) {
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loadError, setLoadError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [pending, setPending] = useState("");
  const busy = useRef(false);
  const [feedback, setFeedback] = useState(null);
  const [errors, setErrors] = useState({});
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [fileInputKey, setFileInputKey] = useState(0);
  const [confirmRemoval, setConfirmRemoval] = useState(false);

  useEffect(() => {
    let active = true;
    fetchProfile()
      .then((account) => {
        if (!active) return;
        setProfile(account);
        setName(account.name);
        setPhone(account.phone ?? "");
      })
      .catch((error) => {
        if (active) setLoadError(getApiError(error).message);
      });
    return () => {
      active = false;
    };
  }, [userId, refresh]);

  if (loadError)
    return (
      <ErrorState
        title="Profile unavailable"
        message={loadError}
        onRetry={() => {
          setLoadError("");
          setRefresh((value) => value + 1);
        }}
      />
    );
  if (!profile) return <Loader label="Loading your profile" />;

  const normalizedName = name.trim();
  const normalizedPhone = phone.trim();
  const nameChanged = normalizedName !== profile.name;
  const phoneChanged = normalizedPhone !== (profile.phone ?? "");

  async function saveDetails(event) {
    event.preventDefault();
    if (busy.current || (!nameChanged && !phoneChanged)) return;
    const nextErrors = { name: validateName(name) };
    if (phoneChanged && !isValidPhone(normalizedPhone)) {
      nextErrors.phone = normalizedPhone
        ? "Enter a phone number with 7 to 15 digits and up to 40 characters."
        : "Enter a new phone number to change the saved number.";
    }
    setErrors(nextErrors);
    setFeedback(null);
    if (focusFirstError(event.currentTarget, nextErrors)) return;
    busy.current = true;
    setPending("profile");
    try {
      const updated = await saveProfile({
        ...(nameChanged && { name: normalizedName }),
        ...(phoneChanged && { phone: normalizedPhone }),
      });
      setProfile(updated);
      setName(updated.name);
      setPhone(updated.phone ?? "");
      onProfileChange?.(updated);
      setFeedback({ tone: "success", message: "Profile saved." });
    } catch (error) {
      const result = getApiError(error, ["name", "phone"]);
      setErrors(result.errors);
      setFeedback({ tone: "error", message: result.message });
    } finally {
      busy.current = false;
      setPending("");
    }
  }

  function pickFile(selected, validationError) {
    const error =
      validationError ||
      (!pictureTypes.includes(selected.type) &&
        "Choose a JPEG, PNG or WebP image.");
    setFileError(error || "");
    setFile(error ? null : selected);
    setFeedback(null);
  }

  async function updatePicture(remove) {
    if (busy.current || (!remove && !file)) return;
    busy.current = true;
    setPending(remove ? "remove" : "upload");
    setFeedback(null);
    try {
      let updated;
      if (remove) {
        const { profileImage } = await removeProfilePicture();
        updated = { ...profile, profileImage };
      } else {
        updated = await uploadProfilePicture(file);
      }
      setProfile(updated);
      onProfileChange?.(updated);
      setFile(null);
      setFileError("");
      setFileInputKey((value) => value + 1);
      setConfirmRemoval(false);
      setFeedback({
        tone: "success",
        message: remove ? "Profile picture removed." : "Profile picture saved.",
      });
    } catch (error) {
      setConfirmRemoval(false);
      setFeedback({ tone: "error", message: getApiError(error).message });
    } finally {
      busy.current = false;
      setPending("");
    }
  }

  return (
    <div className="space-y-4">
      {feedback && (
        <Alert dynamic tone={feedback.tone}>
          {feedback.message}
        </Alert>
      )}
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,.65fr)]">
        <section
          className="rounded-[28px] bg-surface p-5 sm:p-7"
          aria-labelledby="profile-details"
        >
          <h2
            id="profile-details"
            className="mb-6 flex items-center gap-3 text-xl font-semibold tracking-tight"
          >
            <span className="grid size-11 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
              <FiUser aria-hidden="true" />
            </span>
            Profile details
          </h2>
          <form
            className="account-form space-y-5"
            onSubmit={saveDetails}
            noValidate
          >
            <div className="account-form grid min-w-0 gap-4 sm:grid-cols-2">
              <FormField
                id="account-name"
                label="Full name"
                labelIcon={FiUser}
                error={errors.name}
                required
              >
                <Input
                  name="name"
                  placeholder="Your full name"
                  autoComplete="name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    setErrors({ ...errors, name: "" });
                  }}
                  disabled={Boolean(pending)}
                />
              </FormField>
              <FormField
                id="account-phone"
                label="Phone number"
                labelIcon={FiPhone}
                error={errors.phone}
                hint="Optional. You can replace a saved number."
              >
                <Input
                  name="phone"
                  placeholder="Enter phone number"
                  autoComplete="tel"
                  type="tel"
                  inputMode="tel"
                  maxLength={40}
                  value={phone}
                  onChange={(event) => {
                    setPhone(cleanPhone(event.target.value));
                    setErrors({ ...errors, phone: "" });
                  }}
                  disabled={Boolean(pending)}
                />
              </FormField>
            </div>
            <dl className="grid gap-4 rounded-[22px] bg-app p-5 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <dt className="mb-1 flex items-center gap-2 text-sm font-semibold tracking-tight">
                  <FiMail size={16} aria-hidden="true" />
                  Email address
                </dt>
                <dd className="text-sm text-ink-secondary">{profile.email}</dd>
              </div>
              <div>
                <dt className="mb-1 flex items-center gap-2 text-sm font-semibold tracking-tight">
                  <FiShield size={16} aria-hidden="true" />
                  Account role
                </dt>
                <dd className="text-sm capitalize text-ink-secondary">
                  {profile.role === "admin" ? "Administrator" : profile.role}
                </dd>
              </div>
            </dl>
            <Button
              type="submit"
              leadingIcon={<FiCheck aria-hidden="true" />}
              className="px-6! max-sm:w-full"
              loading={pending === "profile"}
              disabled={Boolean(pending) || (!nameChanged && !phoneChanged)}
            >
              Save profile
            </Button>
          </form>
        </section>
        <section
          className="min-w-0 space-y-4 rounded-[28px] bg-surface p-5 sm:p-7"
          aria-labelledby="profile-picture"
        >
          <div className="flex flex-wrap items-center gap-4">
            <Avatar
              size="lg"
              src={profileImageUrl(profile.profileImage)}
              name={profile.name}
            />
            <div>
              <h2 id="profile-picture" className="text-xl font-semibold">
                Profile picture
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                JPEG, PNG or WebP, up to 2 MB.
              </p>
            </div>
          </div>
          <div className="account-form pt-2">
            <FileUpload
              labelIcon={FiCamera}
              key={fileInputKey}
              label="Choose a picture"
              accept={pictureTypes.join(",")}
              maxBytes={maxPictureBytes}
              onChange={pickFile}
              error={fileError}
              disabled={Boolean(pending)}
            />
          </div>
          <div className="flex flex-wrap gap-2 [&>button]:rounded-full!">
            <Button
              loading={pending === "upload"}
              disabled={!file || Boolean(pending)}
              onClick={() => updatePicture(false)}
            >
              {profile.profileImage ? "Replace picture" : "Upload picture"}
            </Button>
            {profile.profileImage && (
              <Button
                variant="outline"
                disabled={Boolean(pending)}
                onClick={() => setConfirmRemoval(true)}
              >
                Remove picture
              </Button>
            )}
          </div>
        </section>
      </div>
      <ConfirmDialog
        open={confirmRemoval}
        title="Remove profile picture?"
        description="Your initials will appear in place of the picture."
        confirmLabel="Remove picture"
        destructive
        pending={pending === "remove"}
        onConfirm={() => updatePicture(true)}
        onCancel={() => setConfirmRemoval(false)}
      />
    </div>
  );
}
