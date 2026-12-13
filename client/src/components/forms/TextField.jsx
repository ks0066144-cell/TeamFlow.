export default function TextField({
  id,
  label,
  icon: Icon,
  error,
  hint,
  className = "",
  ...inputProps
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
      <div className="field-control">
        {Icon && (
          <span className="field-icon" aria-hidden="true">
            <Icon size={18} />
          </span>
        )}
        <input
          id={id}
          className={`field-input ${Icon ? "has-icon" : ""}`}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy || undefined}
          {...inputProps}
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
