type StateTone = "neutral" | "info" | "warning" | "error";

type StateBlockProps = {
  title: string;
  description: string;
  tone?: StateTone;
};

const toneClasses: Record<StateTone, string> = {
  neutral: "border-slate-200 bg-slate-50 text-slate-700",
  info: "border-blue-200 bg-blue-50 text-blue-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  error: "border-red-200 bg-red-50 text-red-800",
};

export function StateBlock({ title, description, tone = "neutral" }: StateBlockProps) {
  return (
    <div className={`state-block ${toneClasses[tone]}`} role={tone === "error" ? "alert" : "status"}>
      <p className="font-semibold">{title}</p>
      <p className="mt-1 text-sm opacity-90">{description}</p>
    </div>
  );
}
