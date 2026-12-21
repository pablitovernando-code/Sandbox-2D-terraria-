import React from "react";
import styles from "./Button.module.css";
type Variant = "primary" | "outline" | "ghost" | "link" | "secondary" | "destructive";
type Size = "sm" | "md";
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> { variant?: Variant; size?: Size; }
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ children, variant = "primary", size = "md", className, type = "button", ...props }, ref) => (
    <button ref={ref} type={type} className={[styles.button, styles[variant], styles[size], className || ""].filter(Boolean).join(" ")} {...props}>
      {children}
    </button>
  ),
);
Button.displayName = "Button";
