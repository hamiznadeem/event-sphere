import {
  FiPlus,
  FiTag,
  FiEdit3,
  FiMessageSquare,
  FiArrowRight,
} from "react-icons/fi";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";
import Select from "../../common/Select.jsx";
import Textarea from "../../common/Textarea.jsx";
import {
  ExpoPicker,
  helpPanel,
  HelpHeading,
  optionsFor,
  ticketCategories,
} from "./HelpFields.jsx";
import { getApiError } from "../../../services/api.js";
import { ownSupportApi } from "../../../services/participantHelpService.js";

export default function TicketForm({ role, initialExpo, contact = false }) {
  const navigate = useNavigate();
  const [expo, setExpo] = useState(initialExpo);
  const [category, setCategory] = useState("general");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  async function submit(event) {
    event.preventDefault();
    if (pending) return;
    const errors = {};
    if (subject.trim().length < 5)
      errors.subject = "Enter at least 5 characters.";
    if (description.trim().length < 10)
      errors.description = "Enter at least 10 characters.";
    if (Object.keys(errors).length) {
      setError({ message: "Check the marked fields.", errors });
      return;
    }
    setPending(true);
    setError(null);
    try {
      const ticket = await ownSupportApi.create({
        category,
        subject: subject.trim(),
        description: description.trim(),
        ...(expo?.id && { expoId: expo.id }),
      });
      navigate("/" + role + "/support/" + ticket.id, {
        state: { created: true },
      });
    } catch (failure) {
      setError(getApiError(failure, ["category", "subject", "description"]));
    } finally {
      setPending(false);
    }
  }
  return (
    <section
      className={contact ? "min-w-0 space-y-5" : helpPanel}
      aria-labelledby="open-ticket"
    >
      {contact ? (
        <h2 id="open-ticket" className="text-2xl font-semibold tracking-tight">
          Open a support ticket
        </h2>
      ) : (
        <HelpHeading id="open-ticket" icon={FiPlus} compose>
          Open a support ticket
        </HelpHeading>
      )}
      <form
        onSubmit={submit}
        className={
          contact
            ? "account-form contact-form space-y-4"
            : "account-form space-y-4"
        }
      >
        {error && (
          <Alert tone="error" dynamic>
            {error.message}
          </Alert>
        )}
        <ExpoPicker
          purpose="support"
          contact={contact}
          role={role}
          value={expo}
          onChange={setExpo}
          disabled={pending}
        />
        <FormField
          id="ticket-category"
          label="Category"
          labelIcon={FiTag}
          required
          error={error?.errors?.category}
        >
          <Select
            options={optionsFor(ticketCategories)}
            disabled={pending}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          />
        </FormField>
        <FormField
          id="ticket-subject"
          label="Subject"
          labelIcon={FiEdit3}
          required
          error={error?.errors?.subject}
        >
          <Input
            placeholder="What do you need help with?"
            value={subject}
            minLength={5}
            maxLength={150}
            disabled={pending}
            onChange={(event) => setSubject(event.target.value)}
          />
        </FormField>
        <FormField
          id="ticket-description"
          label="Describe the issue"
          labelIcon={FiMessageSquare}
          required
          error={error?.errors?.description}
        >
          <Textarea
            placeholder="Include any relevant dates, names or error messages."
            value={description}
            minLength={10}
            maxLength={3000}
            disabled={pending}
            onChange={(event) => setDescription(event.target.value)}
          />
        </FormField>
        <Button
          type="submit"
          className="w-full"
          trailingIcon={<FiArrowRight aria-hidden="true" size={18} />}
          loading={pending}
        >
          Create ticket
        </Button>
      </form>
    </section>
  );
}
