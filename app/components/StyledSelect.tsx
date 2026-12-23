"use client";

import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { Check, ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./StyledSelect.module.css";

type Option = { value: string; label: string; shortLabel?: string; lang?: string };

type Props = {
  id?: string;
  name?: string;
  label: string;
  options: readonly Option[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  describedBy?: string;
  invalid?: boolean;
  wrapperClassName?: string;
  leadingIcon?: ReactNode;
};

export default function StyledSelect({
  id, name, label, options, value, defaultValue, onValueChange, describedBy, invalid, wrapperClassName, leadingIcon,
}: Props) {
  return (
    <Listbox
      as="div"
      className={wrapperClassName ? `${styles.control} ${wrapperClassName}` : styles.control}
      name={name}
      value={value}
      defaultValue={value === undefined ? (defaultValue ?? options[0]?.value) : undefined}
      onChange={onValueChange}
      invalid={invalid}
      disabled={!options.length}
    >
      {({ value: current }) => {
        const selected = options.find((option) => option.value === current);
        return (
          <>
            <ListboxButton
              id={id}
              className={styles.trigger}
              aria-label={selected ? `${label}: ${selected.label}` : label}
              aria-describedby={describedBy}
              aria-invalid={invalid || undefined}
            >
              {leadingIcon}
              <span className={styles.value} lang={selected?.lang}>{selected?.shortLabel ?? selected?.label ?? label}</span>
              <ChevronDown className={styles.arrow} aria-hidden="true" size={16} strokeWidth={1.8} />
            </ListboxButton>
            <ListboxOptions
              anchor={{ to: "bottom start", gap: ".4rem", padding: ".75rem" }}
              modal={false}
              className={styles.menu}
            >
              {options.map((option) => (
                <ListboxOption key={option.value} value={option.value} lang={option.lang} className={styles.option}>
                  <span>{option.label}</span>
                  <Check className={styles.check} aria-hidden="true" size={16} strokeWidth={1.9} />
                </ListboxOption>
              ))}
            </ListboxOptions>
          </>
        );
      }}
    </Listbox>
  );
}
