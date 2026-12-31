declare const __ENRAMADA_VERSION__: string | undefined;

export const APP_VERSION: string =
  typeof __ENRAMADA_VERSION__ === "string" && __ENRAMADA_VERSION__.trim() ? __ENRAMADA_VERSION__.trim() : "dev";
