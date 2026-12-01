import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, CSSProperties } from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "danger"
  | "super"
  | "outline"
  | "ghost"
  | "white"
  | "locked"
  | "golden";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "bg-duo-green text-white [--btn-shadow:var(--green-dark)] hover:brightness-105",
  secondary: "bg-duo-blue text-white [--btn-shadow:var(--blue-dark)] hover:brightness-105 dark:text-[#131f24]",
  danger: "bg-duo-red text-white [--btn-shadow:var(--red-dark)] hover:brightness-105 dark:text-[#131f24]",
  super: "bg-[#3c4dff] text-white [--btn-shadow:#2b37c9] hover:brightness-110",
  golden: "bg-duo-yellow text-[#7a5200] [--btn-shadow:var(--yellow-dark)] hover:brightness-105",
  outline:
    "bg-surface text-duo-blue border-2 border-line [--btn-shadow:var(--border)] hover:bg-hover",
  ghost: "bg-transparent text-duo-blue shadow-none! hover:bg-hover active:translate-y-0!",
  white: "bg-white text-[var(--unit,#58cc02)] [--btn-shadow:rgba(0,0,0,.18)] hover:brightness-95",
  locked: "bg-locked text-locked-icon [--btn-shadow:var(--locked-dark)] cursor-default",
};

const BASE =
  "relative inline-flex select-none items-center justify-center gap-2 rounded-2xl px-5 h-12 text-[15px] font-extrabold uppercase tracking-[0.8px] " +
  "shadow-[0_4px_0_var(--btn-shadow)] transition-[filter,transform,box-shadow,background-color] duration-100 " +
  "active:translate-y-[4px] active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-duo-blue " +
  "disabled:bg-locked! disabled:text-locked-icon! disabled:[--btn-shadow:var(--locked-dark)] disabled:active:translate-y-0 disabled:active:shadow-[0_4px_0_var(--btn-shadow)] disabled:hover:brightness-100";

export function buttonClass(variant: ButtonVariant = "primary", className?: string) {
  return cn(BASE, VARIANTS[variant], className);
}

export function Button({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; style?: CSSProperties }) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant }) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}
