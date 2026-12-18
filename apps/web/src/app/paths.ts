export const paths = {
  home: "/",
  explorer: "/explorar",
  methodology: "/metodologia",
  data: "/datos",
  person: (id: string) => `/persona/${encodeURIComponent(id)}`,
  organization: (id: string) => `/organizacion/${encodeURIComponent(id)}`,
  case: (code: string) => `/caso/${encodeURIComponent(code)}`,
  source: (id: string) => `/fuente/${encodeURIComponent(id)}`,
} as const;
