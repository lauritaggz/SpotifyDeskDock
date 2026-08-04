import type { ButtonHTMLAttributes, ReactNode } from "react";

import styles from "./IconButton.module.css";

type IconButtonSize = "md" | "lg";

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  children: ReactNode;
  size?: IconButtonSize;
  pressed?: boolean;
  dominant?: boolean;
}

export function IconButton({
  label,
  children,
  size = "md",
  pressed,
  dominant = false,
  className,
  type = "button",
  ...rest
}: IconButtonProps) {
  const classes = [
    styles.button,
    styles[size],
    dominant ? styles.dominant : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type={type}
      className={classes}
      aria-label={label}
      title={label}
      {...(pressed === undefined ? {} : { "aria-pressed": pressed })}
      {...rest}
    >
      {children}
    </button>
  );
}
