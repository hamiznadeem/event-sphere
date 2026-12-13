import { FiStar, FiMessageSquare, FiSend } from "react-icons/fi";
import { useState } from "react";
import Button from "../../common/Button.jsx";
import FormField from "../../common/FormField.jsx";
import Textarea from "../../common/Textarea.jsx";

export default function FeedbackForm({
  initial,
  pending,
  submitLabel,
  fieldErrors,
  onSubmit,
}) {
  const [rating, setRating] = useState(initial?.rating ?? 0);
  const [comment, setComment] = useState(initial?.comment ?? "");
  return (
    <form
      className="account-form space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending && rating) onSubmit({ rating, comment: comment.trim() });
      }}
    >
      <fieldset disabled={pending}>
        <legend className="mb-2 text-sm font-medium">
          <span className="flex items-center gap-2">
            <FiStar
              size={16}
              className="text-ink-secondary"
              aria-hidden="true"
            />
            Rating out of five{" "}
            <span className="text-error" aria-hidden="true">
              *
            </span>
          </span>
        </legend>
        <div className="grid grid-cols-5 gap-1.5">
          {[1, 2, 3, 4, 5].map((value) => (
            <label
              key={value}
              className="cursor-pointer rounded-2xl! py-0! shadow-none!"
            >
              <input
                type="radio"
                name="rating"
                value={value}
                checked={rating === value}
                aria-label={value + " out of 5"}
                onChange={() => setRating(value)}
                required
                className="peer sr-only"
              />
              <span className="flex min-h-14 flex-col gap-1 items-center justify-center rounded-2xl hover:bg-hover border border-line bg-surface-soft text-sm font-semibold peer-checked:bg-action peer-checked:text-action-text peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent">
                <FiStar
                  size={16}
                  aria-hidden="true"
                  fill={value <= rating ? "currentColor" : "none"}
                />
                {value}
              </span>
            </label>
          ))}
        </div>
        {fieldErrors?.rating && (
          <p className="mt-2 text-sm text-error">{fieldErrors.rating}</p>
        )}
      </fieldset>
      <FormField
        id="feedback-comment"
        labelIcon={FiMessageSquare}
        label="Comment (optional)"
        error={fieldErrors?.comment}
        hint="Up to 2,000 characters."
      >
        <Textarea
          placeholder="What worked well? What could be better?"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          maxLength={2000}
          disabled={pending}
        />
      </FormField>
      <Button
        className="w-full"
        trailingIcon={<FiSend aria-hidden="true" />}
        type="submit"
        disabled={!rating}
        loading={pending}
      >
        {submitLabel}
      </Button>
    </form>
  );
}
