import {
  FiMap,
  FiHome,
  FiLayers,
  FiMaximize2,
  FiMaximize,
  FiAlignLeft,
  FiSave,
} from "react-icons/fi";
import Textarea from "../../common/Textarea.jsx";
import { useState } from "react";
import Button from "../../common/Button.jsx";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";

export default function FloorForm({ initial, onSave, pending }) {
  const [values, setValues] = useState({
    name: initial?.name || "",
    hallName: initial?.hallName || "",
    description: initial?.description || "",
    floorNumber: initial?.floorNumber ?? 0,
    width: initial?.width ?? 1000,
    height: initial?.height ?? 700,
  });
  const change = (event) =>
    setValues((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  function submit(event) {
    event.preventDefault();
    const body = {
      ...values,
      floorNumber: Number(values.floorNumber),
      width: Number(values.width),
      height: Number(values.height),
    };
    if (
      !Number.isInteger(body.width) ||
      !Number.isInteger(body.height) ||
      body.width < 1 ||
      body.height < 1 ||
      body.width > 10000 ||
      body.height > 10000 ||
      !Number.isInteger(body.floorNumber) ||
      body.floorNumber < -100 ||
      body.floorNumber > 100
    )
      return;
    onSave(body);
  }
  return (
    <form
      onSubmit={submit}
      className="account-form grid gap-4 rounded-[28px] bg-surface p-4 sm:grid-cols-2 sm:p-6 [&>div]:min-w-0"
    >
      <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight sm:col-span-2">
        <span className="grid size-11 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
          <FiMap aria-hidden="true" />
        </span>
        {initial ? "Edit floor plan" : "New floor plan"}
      </h2>
      <FormField
        labelIcon={FiMap}
        id="floor-name"
        label="Floor plan name"
        required
      >
        <Input
          name="name"
          placeholder="Main exhibition floor"
          value={values.name}
          minLength={2}
          maxLength={80}
          onChange={change}
          disabled={pending}
        />
      </FormField>
      <FormField labelIcon={FiHome} id="floor-hall" label="Hall name" required>
        <Input
          name="hallName"
          placeholder="Hall A"
          value={values.hallName}
          minLength={2}
          maxLength={80}
          onChange={change}
          disabled={pending}
        />
      </FormField>
      <FormField labelIcon={FiLayers} id="floor-number" label="Floor number">
        <Input
          name="floorNumber"
          type="number"
          min={-100}
          max={100}
          step="1"
          value={values.floorNumber}
          onChange={change}
          disabled={pending}
        />
      </FormField>
      <div className="account-form grid grid-cols-2 gap-3 [&>div]:min-w-0">
        <FormField
          labelIcon={FiMaximize2}
          id="floor-width"
          label="Width"
          required
        >
          <Input
            name="width"
            type="number"
            min={1}
            max={10000}
            step="1"
            value={values.width}
            onChange={change}
            disabled={pending}
          />
        </FormField>
        <FormField
          labelIcon={FiMaximize}
          id="floor-height"
          label="Height"
          required
        >
          <Input
            name="height"
            type="number"
            min={1}
            max={10000}
            step="1"
            value={values.height}
            onChange={change}
            disabled={pending}
          />
        </FormField>
      </div>
      <p className="sm:col-span-2 text-sm text-ink-secondary">
        Width and height use map units. Booth sizes are measured separately in
        metres.
      </p>
      <div className="account-form sm:col-span-2">
        <FormField
          labelIcon={FiAlignLeft}
          id="floor-description"
          label="Description"
        >
          <Textarea
            rows={3}
            placeholder="Add an optional description"
            id="floor-description"
            name="description"
            value={values.description}
            maxLength={2000}
            onChange={change}
            disabled={pending}
          />
        </FormField>
      </div>
      <div className="account-form sm:col-span-2">
        <Button
          className="max-sm:w-full"
          leadingIcon={<FiSave aria-hidden="true" />}
          type="submit"
          loading={pending}
        >
          {initial ? "Save floor plan" : "Create floor plan"}
        </Button>
      </div>
    </form>
  );
}
