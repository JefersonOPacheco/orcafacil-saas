import type { PlatformBrand } from "@/server/platform-brand";

/** Logo (ou nome com a inicial) da plataforma. */
export function PlatformMark({ brand, size = "md", invert = false }: { brand: PlatformBrand; size?: "sm" | "md" | "lg"; invert?: boolean }) {
  const h = size === "lg" ? "h-12" : size === "sm" ? "h-6" : "h-9";
  if (brand.logoUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={brand.logoUrl} alt={brand.name} className={`${h} w-auto max-w-[240px] object-contain`} />;
  }
  const box = size === "lg" ? "h-10 w-10 text-lg" : size === "sm" ? "h-6 w-6 text-xs" : "h-8 w-8 text-sm";
  const text = size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-lg";
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`grid ${box} place-items-center rounded-lg font-bold text-white`} style={{ background: brand.color }}>
        {brand.name.charAt(0).toUpperCase()}
      </span>
      <span className={`${text} font-bold ${invert ? "text-white" : "text-slate-900"}`}>{brand.name}</span>
    </span>
  );
}
