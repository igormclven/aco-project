import type { ComponentPropsWithoutRef, ComponentPropsWithRef, ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { cn } from "../../lib/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "inverse";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonStyleOptions {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

const baseClasses =
  "inline-flex items-center justify-center gap-2 rounded-md font-sans font-medium transition duration-150 ease-out disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-accent text-accent-contrast shadow-button hover:bg-accent-strong active:bg-accent-strong",
  secondary:
    "border border-rule-strong bg-paper-raised text-ink hover:border-ink-faint hover:bg-paper-sunk",
  ghost: "text-ink hover:bg-paper-sunk",
  inverse: "bg-paper text-ink shadow-button hover:bg-highlight-soft",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "min-h-9 px-3 py-1.5 text-sm",
  md: "min-h-11 px-4 py-2 text-sm",
  lg: "min-h-12 px-5 py-2.5 text-base",
};

/** Clases del botón para reutilizar el estilo en enlaces u otros elementos. */
export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: ButtonStyleOptions = {}): string {
  return cn(baseClasses, variantClasses[variant], sizeClasses[size], className);
}

export interface ButtonProps extends ComponentPropsWithRef<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return <button type={type} className={buttonStyles({ variant, size, className })} {...props} />;
}

type LinkButtonCommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
};

type InternalLinkButtonProps = LinkButtonCommonProps & { to: string } & Omit<
    LinkProps,
    "to" | "className" | "children"
  >;

type ExternalLinkButtonProps = LinkButtonCommonProps & { href: string } & Omit<
    ComponentPropsWithoutRef<"a">,
    "href" | "className" | "children"
  >;

export type LinkButtonProps = InternalLinkButtonProps | ExternalLinkButtonProps;

type InternalLinkRest = { to: string } & Omit<LinkProps, "to" | "className" | "children">;
type ExternalLinkRest = { href: string } & Omit<
  ComponentPropsWithoutRef<"a">,
  "href" | "className" | "children"
>;

/**
 * Enlace con apariencia de botón. Con `to` navega con React Router; con `href`
 * renderiza un enlace externo y añade `noopener noreferrer` si abre en otra pestaña.
 */
export function LinkButton(props: LinkButtonProps) {
  const { variant = "primary", size = "md", className, children, ...rest } = props;
  const classes = buttonStyles({ variant, size, className });

  if ("href" in props && typeof props.href === "string") {
    const { href, target, rel, ...anchorProps } = rest as ExternalLinkRest;
    const relTokens = new Set((rel ?? "").split(/\s+/).filter(Boolean));
    if (target === "_blank") {
      relTokens.add("noopener");
      relTokens.add("noreferrer");
    }
    const safeRel = relTokens.size > 0 ? Array.from(relTokens).join(" ") : undefined;
    return (
      <a href={href} target={target} rel={safeRel} className={classes} {...anchorProps}>
        {children}
      </a>
    );
  }

  const { to, ...linkProps } = rest as InternalLinkRest;
  return (
    <Link to={to} className={classes} {...linkProps}>
      {children}
    </Link>
  );
}
