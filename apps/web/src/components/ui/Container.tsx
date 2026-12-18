import { createElement, type HTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export type ContainerElement =
  "div" | "section" | "article" | "aside" | "header" | "footer" | "nav" | "main";
export type ContainerSize = "default" | "wide" | "narrow" | "prose";

export interface ContainerProps extends HTMLAttributes<HTMLElement> {
  as?: ContainerElement;
  size?: ContainerSize;
}

const sizeClasses: Record<ContainerSize, string> = {
  default: "max-w-6xl",
  wide: "max-w-7xl",
  narrow: "max-w-4xl",
  prose: "max-w-prose",
};

/** Contenedor centrado con anchos editoriales y padding horizontal responsive. */
export function Container({ as = "div", size = "default", className, ...props }: ContainerProps) {
  return createElement(as, {
    className: cn("mx-auto w-full px-4 sm:px-6 lg:px-8", sizeClasses[size], className),
    ...props,
  });
}
