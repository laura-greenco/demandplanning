import { Boxes, Construction } from "lucide-react";

export default function SobrestockPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Sobrestock</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Artículos con exceso de inventario respecto al nivel óptimo
        </p>
      </div>

      <div className="flex flex-col items-center justify-center py-32 gap-6">
        <div className="relative">
          <div className="p-6 rounded-full bg-amber-50 border border-amber-100">
            <Boxes className="w-14 h-14 text-amber-500" />
          </div>
          <div className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-background border border-border shadow-sm">
            <Construction className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>

        <div className="text-center max-w-sm">
          <h3 className="text-lg font-bold mb-2">Módulo en preparación</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Este módulo mostrará los artículos con niveles de inventario superiores al óptimo,
            permitiendo identificar oportunidades de reducción de capital inmovilizado.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 mt-2 w-full max-w-lg">
          {[
            { label: "Artículos en sobrestock", desc: "SKUs con exceso" },
            { label: "Valor inmovilizado", desc: "Capital en exceso" },
            { label: "Días de cobertura extra", desc: "Semanas sobre el óptimo" },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-xl border border-border bg-muted/20 p-4 text-center">
              <div className="h-7 w-16 mx-auto rounded bg-muted/60 mb-2" />
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide leading-tight">{kpi.label}</p>
              <p className="text-[10px] text-muted-foreground/60 mt-0.5">{kpi.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
