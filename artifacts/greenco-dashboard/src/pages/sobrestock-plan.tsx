import { Zap, Construction, ArrowDownCircle, RefreshCw, Tag } from "lucide-react";

const ACCIONES = [
  {
    icon: ArrowDownCircle,
    label: "Reducir orden",
    desc: "Ajustar cantidad de próxima OC al nivel óptimo",
    color: "bg-blue-50 text-blue-600 border-blue-100",
  },
  {
    icon: RefreshCw,
    label: "Rotar stock",
    desc: "Priorizar en ventas para liberar inventario",
    color: "bg-emerald-50 text-emerald-600 border-emerald-100",
  },
  {
    icon: Tag,
    label: "Promocionar",
    desc: "Acción comercial para acelerar la salida",
    color: "bg-amber-50 text-amber-600 border-amber-100",
  },
];

export default function SobrestockPlanPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Plan de acción · Sobrestock</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Acciones sugeridas para normalizar niveles de inventario elevados
        </p>
      </div>

      <div className="flex flex-col items-center justify-center py-24 gap-8">
        <div className="relative">
          <div className="p-6 rounded-full bg-violet-50 border border-violet-100">
            <Zap className="w-14 h-14 text-violet-500" />
          </div>
          <div className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-background border border-border shadow-sm">
            <Construction className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>

        <div className="text-center max-w-sm">
          <h3 className="text-lg font-bold mb-2">Módulo en preparación</h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Este módulo generará acciones sugeridas por artículo para reducir el sobrestock
            según el nivel de exceso, la rotación y la categoría de gestión.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 w-full max-w-xl">
          {ACCIONES.map((a) => (
            <div key={a.label} className="rounded-xl border border-border bg-card p-5 flex flex-col items-center gap-3 text-center opacity-60">
              <div className={`p-3 rounded-lg border ${a.color}`}>
                <a.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold">{a.label}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5 leading-snug">{a.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
