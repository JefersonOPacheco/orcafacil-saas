import type { PlatformBrand } from "@/server/platform-brand";

/** Logo (ou nome com a inicial) da plataforma. */
export function PlatformMark({ brand, size = "md", invert = false }: { brand: PlatformBrand; size?: "sm" | "md" | "lg"; invert?: boolean }) {
  const h = size === "lg" ? "h-12" : size === "sm" ? "h-6" : "h-9";
  if (brand.logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={brand.logoUrl} alt={brand.name} className={`${h} w-auto max-w-[240px] object-contain`} />;
  }
  const box = size === "lg" ? "h-11 w-11 rounded-xl" : size === "sm" ? "h-6 w-6 rounded-md" : "h-9 w-9 rounded-xl";
  const ico = size === "lg" ? "h-6 w-6" : size === "sm" ? "h-3.5 w-3.5" : "h-5 w-5";
  const text = size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-lg";
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`grid ${box} place-items-center text-white shadow-sm`}
        style={{ background: `linear-gradient(135deg, ${brand.color}, color-mix(in srgb, ${brand.color} 70%, #000000))` }}
      >
        {/* Prancheta com check (o mesmo desenho do ícone do app) */}
        <svg viewBox="0 0 24 24" className={ico} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M9 4h6v3H9zM7 5.5H5.5v15h13v-15H17M8.5 13l2.5 2.5 4.5-5" />
        </svg>
      </span>
      <span className={`${text} font-bold tracking-tight ${invert ? "text-white" : "text-slate-900"}`}>{brand.name}</span>
    </span>
  );
}
