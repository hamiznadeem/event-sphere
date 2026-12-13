import { useState } from "react";
import { FiLock, FiMail, FiPhone, FiUser } from "react-icons/fi";
import { createAdmin, updateAdmin } from "../../services/adminCatalog.js";
import { getApiError } from "../../services/api.js";
import {
  focusFirstError,
  normalizeEmail,
  validateEmail,
  validateName,
  validatePassword,
} from "../../utils/authValidation.js";
import PasswordInput from "../auth/PasswordInput.jsx";
import Alert from "../common/Alert.jsx";
import Button from "../common/Button.jsx";
import FormField from "../common/FormField.jsx";
import Input from "../common/Input.jsx";
import Modal from "../common/Modal.jsx";

export default function AdminFormDialog({ admin, onClose, onSaved }) {
  const editing = Boolean(admin.id);
  const [values, setValues] = useState({
    name: admin.name || "",
    email: admin.email || "",
    phone: admin.phone || "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState("");
  const [pending, setPending] = useState(false);

  function change(event) {
    const { name, value } = event.target;
    setValues({
      ...values,
      [name]: name === "phone" ? value.replace(/[^0-9+ ()-]/g, "") : value,
    });
    setErrors({ ...errors, [name]: "" });
    setFailure("");
  }

  async function save(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const name = values.name.trim();
    const phone = values.phone.trim();
    const issues = { name: validateName(name) };
    if (!editing) issues.email = validateEmail(values.email);
    if (
      phone &&
      (!/^\+?\d[\d ()-]*\d$/.test(phone) ||
        !/^\d{7,15}$/.test(phone.replace(/\D/g, "")))
    ) {
      issues.phone = "Enter a phone number with 7 to 15 digits.";
    }
    if (!editing) issues.password = validatePassword(values.password);
    setErrors(issues);
    if (focusFirstError(form, issues)) return;

    setPending(true);
    setFailure("");
    try {
      if (editing) await updateAdmin(admin.id, { name, phone });
      else
        await createAdmin({
          name,
          email: normalizeEmail(values.email),
          ...(phone && { phone }),
          password: values.password,
        });
      onSaved(name, editing);
    } catch (error) {
      const result = getApiError(error, ["name", "phone", "email", "password"]);
      setErrors(result.errors);
      setFailure(result.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Modal
      open
      title={editing ? "Edit admin" : "Add admin"}
      onClose={() => !pending && onClose()}
    >
      <form
        className="account-form space-y-4"
        noValidate
        onSubmit={save}
        aria-busy={pending}
      >
        <p className="text-sm text-ink-secondary">
          {editing
            ? "You can update this administrator’s name and phone. Their sign-in email stays the same."
            : "This account will have administrator access, including user management."}
        </p>
        <FormField
          id="admin-name"
          label="Full name"
          labelIcon={FiUser}
          error={errors.name}
          required
        >
          <Input
            name="name"
            autoComplete="off"
            placeholder="Enter full name"
            maxLength={100}
            value={values.name}
            onChange={change}
            disabled={pending}
          />
        </FormField>
        <FormField
          id="admin-email"
          label="Email address"
          labelIcon={FiMail}
          error={errors.email}
          required={!editing}
        >
          <Input
            name="email"
            type="email"
            autoComplete="off"
            placeholder="admin@example.com"
            maxLength={254}
            value={values.email}
            onChange={change}
            readOnly={editing}
            disabled={pending}
          />
        </FormField>
        <FormField
          id="admin-phone"
          label="Phone (optional)"
          labelIcon={FiPhone}
          error={errors.phone}
        >
          <Input
            name="phone"
            type="tel"
            autoComplete="off"
            placeholder="Enter phone number"
            maxLength={40}
            value={values.phone}
            onChange={change}
            disabled={pending}
          />
        </FormField>
        {!editing && (
          <FormField
            id="admin-password"
            label="Password"
            labelIcon={FiLock}
            hint="Use at least 8 characters and no more than 72 UTF-8 bytes."
            error={errors.password}
            required
          >
            <PasswordInput
              name="password"
              autoComplete="new-password"
              placeholder="Create a password"
              value={values.password}
              onChange={change}
              disabled={pending}
            />
          </FormField>
        )}
        {failure && (
          <Alert tone="error" dynamic>
            {failure}
          </Alert>
        )}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button variant="outline" disabled={pending} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            {editing ? "Save changes" : "Create admin"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
