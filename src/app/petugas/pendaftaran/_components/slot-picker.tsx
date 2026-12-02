import { formatTime } from "@/lib/format";

export type Slot = {
  id: string;
  session_name: string;
  start_time: string;
  end_time: string;
  capacity: number;
  remaining: number;
  is_full: boolean;
};

// Kartu pilihan sesi. Sesi yang penuh tidak bisa dipilih.
export function SlotPicker({
  slots,
  chosenId,
  onChoose,
}: {
  slots: Slot[];
  chosenId: string | undefined;
  onChoose: (id: string) => void;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {slots.map((slot) => {
        const selected = slot.id === chosenId;

        return (
          <button
            key={slot.id}
            type="button"
            disabled={slot.is_full}
            onClick={() => onChoose(slot.id)}
            aria-pressed={selected}
            className={[
              "rounded-xl border-2 px-4 py-3 text-left",
              selected
                ? "border-teal-700 bg-teal-50"
                : slot.is_full
                  ? "border-slate-200 bg-slate-50"
                  : "border-slate-200 bg-white hover:border-teal-300",
            ].join(" ")}
          >
            <span className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-900">Sesi {slot.session_name}</span>
              <span
                className={`text-xs font-semibold ${
                  selected ? "text-teal-700" : slot.is_full ? "text-red-500" : "text-emerald-600"
                }`}
              >
                {selected ? "✓ Dipilih" : slot.is_full ? "Penuh" : `Sisa ${slot.remaining}`}
              </span>
            </span>
            <span className="mt-0.5 block text-xs text-slate-500">
              {formatTime(slot.start_time)}–{formatTime(slot.end_time)} WIB
            </span>
          </button>
        );
      })}
    </div>
  );
}