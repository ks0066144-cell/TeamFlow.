import { ChevronDown } from "lucide-react";

export default function SelectField({
  id,
  label,
  error,
  hint,
  children,
  className = "",
  ...selectProps
}) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={`field ${error ? "has-error" : ""} ${className}`.trim()}>
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <div className="select-control">
        <select
          id={id}
          className="field-input field-select"
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy || undefined}
          {...selectProps}
        >
          {children}
        </select>
        <ChevronDown
          className="select-chevron"
          size={17}
          aria-hidden="true"
        />
      </div>
      {error ? (
        <p className="field-error" id={errorId}>
          {error}
        </p>
      ) : hint ? (
        <p className="field-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
