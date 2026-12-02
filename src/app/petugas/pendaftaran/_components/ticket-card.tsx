import { formatLongDate, formatTime } from "@/lib/format";

export type Appointment = {
  registration_number: string;
  queue_number: number;
  patient_name: string;
  service_name: string;
  visit_date: string;
  session_name: string;
  start_time: string;
  end_time: string;
};

// Nomor antrean untuk pasien. Hanya kartu ini yang ikut tercetak.
export function TicketCard({ appointment }: { appointment: Appointment }) {
  return (
    <section className="print-area mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm print:mx-auto print:my-12 print:max-w-sm print:shadow-none">
      <div className="bg-teal-700 px-6 py-4 text-white">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-100">
          Nomor antrean
        </p>
        <p className="text-lg font-bold">Klinik Sehat</p>
      </div>
      <div className="p-6 text-center">
        <p className="text-8xl font-bold text-slate-900">{appointment.queue_number}</p>
        <p className="mt-2 text-sm font-semibold text-teal-700">{appointment.service_name}</p>

        <dl className="mt-6 space-y-3 border-t border-dashed border-slate-300 pt-5 text-left text-sm">
          {[
            ["Pasien", appointment.patient_name],
            ["Nomor pendaftaran", appointment.registration_number],
            ["Tanggal", formatLongDate(appointment.visit_date)],
            [
              "Sesi",
              `${appointment.session_name} · ${formatTime(appointment.start_time)}–${formatTime(appointment.end_time)} WIB`,
            ],
          ].map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4">
              <dt className="text-slate-500">{label}</dt>
              <dd className="text-right font-bold text-slate-900">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}