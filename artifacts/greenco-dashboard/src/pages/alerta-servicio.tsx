import { BellRing, Construction } from "lucide-react";

export default function AlertaServicioPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Alerta de Servicio</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Artículos en riesgo crítico de afectar el nivel de servicio al cliente
        </p>
      </div>

      <div className="flex flex-col items-center justify-center py-32 gap-6">
        <div className="relative">
          <div className="p-6 rounded-full bg-red-50 border border-red-100">
            <BellRing className="w-14 h-14 text-red-500" />
          </div>
          <div className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-background border border-border shadow-sm">
            <Construction className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>

        <div className="text-center max-w-sm">
          <h3 className="text-lg font-bold mb-2">Módulo en preparación</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Este módulo identificará artículos con riesgo inminente de quiebre que podrían
            impactar el nivel de servicio, priorizados por urgencia y volumen de venta.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 mt-2 w-full max-w-lg">
          {[
            { label: "Alertas críticas", desc: "Quiebre en menos de 7 días" },
            { label: "Alertas moderadas", desc: "Quiebre en 7–14 días" },
            { label: "Proveedores en riesgo", desc: "Con al menos 1 alerta activa" },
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
