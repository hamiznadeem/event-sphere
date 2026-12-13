import {
  FiHash,
  FiTag,
  FiType,
  FiList,
  FiAlignLeft,
  FiSave,
  FiGrid,
  FiMove,
  FiMaximize2,
  FiMaximize,
} from "react-icons/fi";
import Textarea from "../../common/Textarea.jsx";
import { useState } from "react";
import Button from "../../common/Button.jsx";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";
import Select from "../../common/Select.jsx";

const types = ["standard", "premium", "corner", "custom"].map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
}));
export default function BoothForm({ booth, floor, onSave, pending }) {
  const [values, setValues] = useState({
    boothNumber: booth?.boothNumber || "",
    name: booth?.name || "",
    description: booth?.description || "",
    type: booth?.type || "standard",
    width: booth?.size?.width || 3,
    length: booth?.size?.length || 3,
    x: booth?.position?.x ?? 0,
    y: booth?.position?.y ?? 0,
    positionWidth: booth?.position?.width || 100,
    positionHeight: booth?.position?.height || 100,
    facilities: booth?.facilities?.join(", ") || "",
  });
  const [mapError, setMapError] = useState("");
  const change = (event) => {
    setMapError("");
    setValues((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  };
  function submit(event) {
    event.preventDefault();
    const { x, y, positionWidth, positionHeight, width, length } = values;
    const numbers = [x, y, positionWidth, positionHeight].map(Number);
    if (
      numbers.some((value) => !Number.isInteger(value) || value < 0) ||
      Number(positionWidth) < 1 ||
      Number(positionHeight) < 1 ||
      Number(x) + Number(positionWidth) > floor.width ||
      Number(y) + Number(positionHeight) > floor.height ||
      Number(width) <= 0 ||
      Number(length) <= 0
    ) {
      setMapError(
        "Check the booth dimensions. X plus width and Y plus height must fit inside this floor plan.",
      );
      return;
    }
    onSave({
      boothNumber: values.boothNumber.trim().toUpperCase(),
      name: values.name.trim(),
      description: values.description.trim(),
      type: values.type,
      size: { width: Number(width), length: Number(length), unit: "meter" },
      position: {
        x: Number(x),
        y: Number(y),
        width: Number(positionWidth),
        height: Number(positionHeight),
      },
      facilities: values.facilities
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean),
    });
  }
  return (
    <form
      onSubmit={submit}
      className="account-form grid gap-4 rounded-[28px] bg-surface p-4 sm:grid-cols-2 sm:p-6 [&>div]:min-w-0"
    >
      <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight sm:col-span-2">
        <span className="grid size-11 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
          <FiGrid aria-hidden="true" />
        </span>
        {booth ? "Edit booth" : "New booth"}
      </h2>
      <FormField
        labelIcon={FiHash}
        id="booth-number"
        label="Booth number"
        required
      >
        <Input
          name="boothNumber"
          placeholder="A-01"
          value={values.boothNumber}
          maxLength={40}
          pattern="[A-Za-z0-9][A-Za-z0-9 _\-]*"
          onChange={change}
          disabled={pending}
        />
      </FormField>
      <FormField labelIcon={FiTag} id="booth-type" label="Type">
        <Select
          name="type"
          value={values.type}
          options={types}
          onChange={change}
          disabled={pending}
        />
      </FormField>
      <FormField labelIcon={FiType} id="booth-name" label="Name">
        <Input
          name="name"
          placeholder="Booth name"
          value={values.name}
          maxLength={120}
          onChange={change}
          disabled={pending}
        />
      </FormField>
      <FormField
        labelIcon={FiList}
        id="booth-facilities"
        label="Facilities (comma separated)"
      >
        <Input
          name="facilities"
          placeholder="Power, Wi-Fi"
          value={values.facilities}
          onChange={change}
          disabled={pending}
        />
      </FormField>
      <div className="sm:col-span-2 border-t border-line pt-4">
        <h3 className="font-semibold">Size & placement</h3>
        <p className="mt-1 text-sm text-ink-secondary">
          Enter the physical size in metres, then position the booth on the{" "}
          {floor.width} × {floor.height} map.
        </p>
      </div>
      {[
        ["width", "Size width (m)"],
        ["length", "Size length (m)"],
        ["x", "Map X"],
        ["y", "Map Y"],
        ["positionWidth", "Map width"],
        ["positionHeight", "Map height"],
      ].map(([name, label]) => (
        <FormField
          key={name}
          id={`booth-${name}`}
          label={label}
          labelIcon={
            name === "x" || name === "y"
              ? FiMove
              : name === "width" || name === "positionWidth"
                ? FiMaximize2
                : FiMaximize
          }
          required
        >
          <Input
            name={name}
            type="number"
            min={name === "x" || name === "y" ? 0 : 1}
            max={name === "width" || name === "length" ? 1000 : 10000}
            step={name === "width" || name === "length" ? "0.01" : "1"}
            value={values[name]}
            onChange={change}
            disabled={pending}
          />
        </FormField>
      ))}
      <div className="account-form sm:col-span-2">
        <FormField
          labelIcon={FiAlignLeft}
          id="booth-description"
          label="Description"
        >
          <Textarea
            rows={3}
            placeholder="Add an optional description"
            id="booth-description"
            name="description"
            value={values.description}
            maxLength={2000}
            onChange={change}
            disabled={pending}
          />
        </FormField>
      </div>
      <div className="account-form sm:col-span-2">
        {mapError && (
          <p role="alert" className="mb-3 text-sm text-error">
            {mapError}
          </p>
        )}
        <Button
          className="max-sm:w-full"
          leadingIcon={<FiSave aria-hidden="true" />}
          type="submit"
          loading={pending}
        >
          {booth ? "Save booth" : "Create booth"}
        </Button>
      </div>
    </form>
  );
}
