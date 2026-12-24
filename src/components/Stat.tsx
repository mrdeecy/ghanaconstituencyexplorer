export function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="rounded-xl bg-slate-100/80 px-2 py-2.5 text-center">
      <b className="block text-xl font-bold tabular-nums text-slate-900">{value}</b>
      <span className="text-[11px] text-slate-500">{label}</span>
    </div>
  );
}
