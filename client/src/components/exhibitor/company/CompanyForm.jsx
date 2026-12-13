import {
  callingCode,
  internationalPhone,
  normalizeWebsite,
} from "../../../../../shared/companyContact.mjs";
import { cleanPhone, isValidPhone } from "../../../utils/phone.js";
import { validateEmail } from "../../../utils/authValidation.js";
import SearchableSelect from "../../common/SearchableSelect.jsx";
import {
  industries,
  citiesByCountry,
} from "../../../constants/companyOptions.js";
import {
  FiBriefcase,
  FiGlobe,
  FiMapPin,
  FiPhone,
  FiMail,
  FiLink,
  FiFileText,
  FiHome,
} from "react-icons/fi";
import { useState } from "react";
import Button from "../../common/Button.jsx";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";
import Textarea from "../../common/Textarea.jsx";
import Alert from "../../common/Alert.jsx";
import { getApiError } from "../../../services/api.js";
import {
  createCompanyProfile,
  updateCompanyProfile,
} from "../../../services/exhibitorCompanyService.js";

const limits = {
  companyName: [2, 120],
  companyDescription: [1, 3000],
  industry: [2, 100],
  businessEmail: [3, 254],
  address: [2, 240],
  country: [2, 100],
  city: [2, 100],
  businessPhone: [7, 40],
  website: [0, 300],
};
const labels = {
  companyName: "Company name",
  companyDescription: "Description",
  industry: "Industry",
  businessEmail: "Business email",
  businessPhone: "Business phone",
  address: "Address",
  city: "City",
  country: "Country",
  website: "Website (optional)",
};
const fields = Object.keys(limits);
const inputProps = {
  companyName: { autoComplete: "organization", placeholder: "Company name" },
  businessEmail: {
    type: "email",
    autoComplete: "email",
    placeholder: "name@company.com",
  },
  businessPhone: {
    type: "tel",
    inputMode: "tel",
    autoComplete: "tel",
    placeholder: "Enter phone number",
  },
  address: {
    autoComplete: "street-address",
    placeholder: "Street and building number",
  },
  website: {
    type: "text",
    inputMode: "url",
    autoComplete: "url",
    placeholder: "www.example.com",
  },
};
const icons = {
  companyName: FiHome,
  companyDescription: FiFileText,
  businessEmail: FiMail,
  businessPhone: FiPhone,
  address: FiMapPin,
  website: FiLink,
  industry: FiBriefcase,
  country: FiGlobe,
  city: FiMapPin,
};

function withSaved(options, saved) {
  return saved && !options.includes(saved) ? [saved, ...options] : options;
}

function BusinessPhoneInput({ country, value, ...props }) {
  const code = callingCode(country);
  const local =
    code && value.startsWith(code)
      ? value.slice(code.length).trimStart()
      : value;
  return (
    <div className="relative">
      {code && (
        <span
          id={props.id + "-code"}
          className="pointer-events-none absolute inset-y-0 left-0 flex w-16 select-none items-center justify-center text-sm font-semibold tabular-nums"
        >
          <span className="w-full border-r border-line text-center">
            {code}
          </span>
        </span>
      )}
      <Input
        {...props}
        aria-describedby={
          [code && props.id + "-code", props["aria-describedby"]]
            .filter(Boolean)
            .join(" ") || undefined
        }
        className={code ? "pl-20!" : ""}
        value={local}
        autoComplete={code ? "tel-national" : "tel"}
      />
    </div>
  );
}

function initialValues(profile) {
  const values = Object.fromEntries(
    fields.map((field) => [field, profile?.[field] ?? ""]),
  );
  if (!values.businessPhone.startsWith("+"))
    values.businessPhone = internationalPhone(
      values.businessPhone,
      values.country,
    );
  return values;
}

function validate(values) {
  const errors = {};
  for (const [field, [min, max]] of Object.entries(limits)) {
    const value = values[field].trim();
    if (value.length < min || value.length > max) {
      errors[field] =
        `${labels[field]} must contain ${min} to ${max} characters.`;
    }
  }
  if (validateEmail(values.businessEmail))
    errors.businessEmail = "Enter a valid business email.";
  const code = callingCode(values.country);
  if (
    code &&
    values.businessPhone.startsWith("+") &&
    !values.businessPhone.startsWith(code)
  )
    errors.businessPhone = "Use a number with the " + code + " country code.";
  else if (
    !isValidPhone(values.businessPhone) ||
    !isValidPhone(internationalPhone(values.businessPhone, values.country))
  )
    errors.businessPhone =
      "Enter a phone number with 7 to 15 digits including the country code.";
  if (values.website.trim() && !normalizeWebsite(values.website))
    errors.website = "Enter a domain or HTTP or HTTPS URL without credentials.";
  return errors;
}

export default function CompanyForm({ profile, onSaved, onCancel }) {
  const [values, setValues] = useState(() => initialValues(profile));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const [custom, setCustom] = useState({});
  const options = {
    industry: withSaved(industries, profile?.industry),
    country: withSaved(Object.keys(citiesByCountry), profile?.country),
    city: withSaved(
      Object.hasOwn(citiesByCountry, values.country)
        ? citiesByCountry[values.country]
        : [],
      values.country === profile?.country ? profile.city : "",
    ),
  };

  function changeChoice(field, value, manual) {
    const resetCity = field === "country";
    setCustom({
      ...custom,
      [field]: manual,
      ...(resetCity && { city: false }),
    });
    const next = { ...values, [field]: value };
    if (resetCity) {
      next.city = "";
      const oldCode = callingCode(values.country);
      const newCode = callingCode(value);
      const phone = values.businessPhone.trim();
      const local =
        oldCode && phone.startsWith(oldCode)
          ? phone.slice(oldCode.length).trim()
          : phone;
      next.businessPhone = local ? internationalPhone(local, value) : newCode;
    }
    setValues(next);
    setErrors({
      ...errors,
      [field]: "",
      ...(resetCity && { city: "", businessPhone: "" }),
    });
  }

  function editField(field, value) {
    let next = value;
    if (field === "businessPhone") {
      const code = callingCode(values.country);
      const phone = cleanPhone(value);
      if (code && phone.startsWith("+") && !phone.startsWith(code)) {
        setErrors({
          ...errors,
          businessPhone: "Use a number with the " + code + " country code.",
        });
        return;
      }
      next = phone.startsWith("+") ? phone : code + phone;
    }
    setValues({ ...values, [field]: next });
    setErrors({ ...errors, [field]: "" });
  }

  function checkField(field) {
    const error = validate(values)[field];
    if (!error && field === "businessPhone")
      setValues({
        ...values,
        businessPhone: internationalPhone(values.businessPhone, values.country),
      });
    if (!error && field === "website")
      setValues({ ...values, website: normalizeWebsite(values.website) });
    setErrors({ ...errors, [field]: error });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const checked = validate(values);
    for (const field of Object.keys(options)) {
      if (!values[field].trim())
        checked[field] = custom[field] ? "Enter a value." : "Select an option.";
    }
    setErrors(checked);
    if (Object.keys(checked).length) return;
    setSaving(true);
    setMessage("");
    const payload = Object.fromEntries(
      fields
        .filter((field) => field !== "website" || values.website.trim())
        .map((field) => [field, values[field].trim()]),
    );
    payload.businessPhone = internationalPhone(
      values.businessPhone,
      values.country,
    );
    if (payload.website) payload.website = normalizeWebsite(payload.website);
    else if (profile) payload.website = null;
    try {
      const saved = profile
        ? await updateCompanyProfile(payload)
        : await createCompanyProfile(payload);
      onSaved(saved);
    } catch (failure) {
      const response = getApiError(failure, fields);
      setErrors(response.errors);
      setMessage(response.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="account-form space-y-5 rounded-[28px] bg-surface p-5 sm:p-7"
    >
      <div>
        <h2 className="text-2xl font-semibold">
          {profile ? "Edit company" : "Create your company profile"}
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          One company profile belongs to your exhibitor account.
        </p>
      </div>
      {message && (
        <Alert tone="error" dynamic>
          {message}
        </Alert>
      )}
      <div className="grid gap-5 sm:grid-cols-2">
        {fields.map((field) => (
          <div
            key={field}
            className={
              field === "companyDescription" || field === "address"
                ? "account-form min-w-0 sm:col-span-2"
                : "account-form min-w-0"
            }
          >
            <FormField
              id={`company-${field}`}
              label={labels[field]}
              labelIcon={icons[field]}
              required={field !== "website"}
              error={custom[field] ? undefined : errors[field]}
            >
              {options[field] ? (
                <SearchableSelect
                  key={field === "city" ? values.country : field}
                  label={labels[field]}
                  value={custom[field] ? "__other__" : values[field]}
                  options={[
                    ...options[field].map((option) => ({
                      label: option,
                      value: option,
                    })),
                    { label: "Other (enter manually)", value: "__other__" },
                  ]}
                  disabled={
                    saving || (field === "city" && !values.country.trim())
                  }
                  placeholder={
                    field === "city" && !values.country.trim()
                      ? "Select country first"
                      : "Search " + labels[field].toLowerCase()
                  }
                  onSelect={(value) => {
                    const manual = value === "__other__";
                    changeChoice(field, manual ? "" : value, manual);
                  }}
                />
              ) : field === "businessPhone" ? (
                <BusinessPhoneInput
                  {...inputProps[field]}
                  country={values.country}
                  value={values[field]}
                  maxLength={limits[field][1]}
                  onBlur={() => checkField(field)}
                  onChange={(event) => editField(field, event.target.value)}
                />
              ) : field === "companyDescription" ? (
                <Textarea
                  placeholder="Describe your company, products or services"
                  value={values[field]}
                  maxLength={limits[field][1]}
                  onBlur={() => checkField(field)}
                  onChange={(event) => editField(field, event.target.value)}
                />
              ) : (
                <Input
                  {...inputProps[field]}
                  value={values[field]}
                  maxLength={limits[field][1]}
                  onBlur={() => checkField(field)}
                  onChange={(event) => editField(field, event.target.value)}
                />
              )}
            </FormField>
            {custom[field] && (
              <div className="account-form mt-3">
                <FormField
                  id={`company-${field}-custom`}
                  label={`Other ${labels[field].toLowerCase()}`}
                  labelIcon={icons[field]}
                  required
                  error={errors[field]}
                >
                  <Input
                    value={values[field]}
                    disabled={saving}
                    maxLength={limits[field][1]}
                    onChange={(event) =>
                      changeChoice(field, event.target.value, true)
                    }
                  />
                </FormField>
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={saving}>
          {profile ? "Save company" : "Create company"}
        </Button>
        {onCancel && (
          <Button variant="outline" disabled={saving} onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
