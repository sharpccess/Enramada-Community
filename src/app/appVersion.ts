declare const __ENRAMADA_VERSION__: string | undefined;

export const APP_VERSION: string =
  typeof __ENRAMADA_VERSION__ === "string" && __ENRAMADA_VERSION__.trim() ? __ENRAMADA_VERSION__.trim() : "dev";

/** Versión A.B.C.D del paquete MSIX (mismo mapeo que tool/build_msix.mjs). */
export function msixPackageVersion(v: string = APP_VERSION): string {
  const nums = String(v || "1.0.0")
    .split("-")[0]
    .split(".")
    .map((n) => parseInt(n, 10))
    .filter((n) => Number.isFinite(n));
  while (nums.length < 3) nums.push(0);
  const [major = 0, minor = 0, patch = 0] = nums;
  const out = [major + 1, minor, patch, 0].map((n) => Math.max(0, Math.min(65535, n)));
  return out.join(".");
}

export const PACKAGE_VERSION: string = msixPackageVersion(APP_VERSION);
