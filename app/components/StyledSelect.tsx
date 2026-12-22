import { ChevronDown } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import styles from "./StyledSelect.module.css";

type Props = ComponentProps<"select"> & {
  wrapperClassName?: string;
  leadingIcon?: ReactNode;
};

export default function StyledSelect({ wrapperClassName, leadingIcon, className, ...props }: Props) {
  return (
    <span className={wrapperClassName ? `${styles.control} ${wrapperClassName}` : styles.control}>
      {leadingIcon}
      <select {...props} className={className ? `${styles.input} ${className}` : styles.input} />
      <ChevronDown className={styles.arrow} aria-hidden="true" size={16} strokeWidth={1.8} />
    </span>
  );
}
