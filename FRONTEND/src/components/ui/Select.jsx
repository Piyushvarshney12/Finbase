import { forwardRef, useId } from "react";
import { fieldClasses } from "@/lib/styles";
import { Field, describedBy } from "./Field";

/** Pass <option> elements as children. */
export const Select = forwardRef(function Select(
  { label, error, hint, required, id, className, children, ...props },
  ref
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <Field id={selectId} label={label} error={error} hint={hint} required={required}>
      <select
        ref={ref}
        id={selectId}
        aria-required={required || undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(selectId, error, hint)}
        className={fieldClasses(Boolean(error), className)}
        {...props}
      >
        {children}
      </select>
    </Field>
  );
});