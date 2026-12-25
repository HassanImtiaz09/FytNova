import React from "react";
import { TextField, type TextFieldProps } from "./text-field";
import { useTypedNumber, type TypedNumberProps } from "./use-typed-number";

export interface NumberFieldProps extends TypedNumberProps, Pick<TextFieldProps, "label" | "placeholder" | "accessibilityHint"> {}

/** A box for one number. */
export function NumberField({ value, onChange, required, min, max, decimals = 0, ...field }: NumberFieldProps) {
  const entry = useTypedNumber({ value, onChange, required, min, max, decimals });
  return (
    <TextField
      {...field}
      value={entry.text}
      onChange={entry.type}
      onBlur={entry.finish}
      onSubmitEditing={entry.finish}
      keyboardType={decimals > 0 ? "decimal-pad" : "number-pad"}
      returnKeyType="done"
      selectTextOnFocus
    />
  );
}
