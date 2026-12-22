"use client";

import { createContext, useActionState, useContext, useEffect, useId, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { IDLE, type ActionState } from "@/lib/admin/form";
import StyledSelect from "@/app/components/StyledSelect";

const ErrorsContext = createContext<Record<string, string>>({});

type ActionFormProps = {
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  className?: string;
  /** Empty the fields after a successful save (for "add new" forms). */
  resetOnSuccess?: boolean;
  /** Ask before submitting, for deletions. */
  confirm?: string;
  /** Hide the status line (used by compact row forms that show it elsewhere). */
  quiet?: boolean;
};

// One server action, one form: validation errors come back per field, the message in a live region.
export function ActionForm({ action, children, className, resetOnSuccess, confirm, quiet }: ActionFormProps) {
  const [state, formAction] = useActionState(action, IDLE);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (resetOnSuccess && state.status === "ok") ref.current?.reset();
  }, [resetOnSuccess, state.status, state.nonce]);

  return (
    <ErrorsContext value={state.errors ?? {}}>
      <form
        ref={ref}
        action={formAction}
        className={className}
        onSubmit={(event) => {
          if (confirm && !window.confirm(confirm)) event.preventDefault();
        }}
      >
        {children}
        {!quiet && (
          <p className={`form-status form-status-${state.status}`} role={state.status === "error" ? "alert" : "status"} aria-live="polite">
            {state.message ?? ""}
          </p>
        )}
      </form>
    </ErrorsContext>
  );
}

type FieldProps = {
  name: string;
  label: string;
  defaultValue?: string | number | null;
  type?: "text" | "number" | "tel" | "datetime-local" | "password";
  multiline?: boolean;
  hint?: string;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  inputMode?: "text" | "numeric" | "decimal" | "tel";
  readOnly?: boolean;
  autoComplete?: string;
  onValueChange?: (value: string) => void;
  value?: string;
  className?: string;
};

export function Field({
  name, label, defaultValue, type = "text", multiline, hint, placeholder, required, maxLength, min, max, step, inputMode, readOnly, autoComplete,
  onValueChange, value, className,
}: FieldProps) {
  const errors = useContext(ErrorsContext);
  const id = useId();
  const error = errors[name];
  const describedBy = [error ? `${id}-error` : "", hint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
  const shared = {
    id, name, required, maxLength, placeholder, readOnly,
    "aria-invalid": error ? true : undefined, "aria-describedby": describedBy,
  };
  const controlled = value !== undefined ? { value, onChange: (event: { target: { value: string } }) => onValueChange?.(event.target.value) } : { defaultValue: defaultValue ?? "" };
  return (
    <div className={`field ${className ?? ""}`}>
      <label htmlFor={id}>{label}</label>
      {multiline ? (
        <textarea {...shared} {...controlled} rows={3} />
      ) : (
        <input {...shared} {...controlled} type={type} min={min} max={max} step={step} inputMode={inputMode} autoComplete={autoComplete ?? "off"} />
      )}
      {hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
      {error && <p id={`${id}-error`} className="field-error">{error}</p>}
    </div>
  );
}

export function Check({ name, label, defaultChecked, hint }: { name: string; label: string; defaultChecked?: boolean; hint?: string }) {
  const id = useId();
  return (
    <div className="check">
      <input id={id} type="checkbox" name={name} defaultChecked={defaultChecked} />
      <label htmlFor={id}>{label}</label>
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function Select({ name, label, defaultValue, options, hint }: {
  name: string; label: string; defaultValue?: string; options: { value: string; label: string }[]; hint?: string;
}) {
  const id = useId();
  const errors = useContext(ErrorsContext);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <StyledSelect
        id={id}
        name={name}
        label={label}
        defaultValue={defaultValue}
        invalid={Boolean(errors[name])}
        describedBy={errors[name] ? `${id}-error` : hint ? `${id}-hint` : undefined}
        options={options}
      />
      {hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
      {errors[name] && <p id={`${id}-error`} className="field-error">{errors[name]}</p>}
    </div>
  );
}

export function Submit({ children, variant = "primary", pending: pendingLabel = "Сохраняем…" }: { children: ReactNode; variant?: "primary" | "danger" | "quiet"; pending?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`btn btn-${variant}`} disabled={pending}>
      {pending ? pendingLabel : children}
    </button>
  );
}
