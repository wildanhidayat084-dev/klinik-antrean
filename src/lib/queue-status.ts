// Status antrean yang dilihat pasien, dipetakan dari status di database.
//
//   database                          tampil ke pasien
//   pending / confirmed / checked_in  Menunggu
//   in_progress                       Sedang dipanggil
//   completed                         Selesai dilayani
//   cancelled                         Dibatalkan

export type QueueStatusCode = "waiting" | "called" | "done" | "cancelled";

export const QUEUE_STATUS_LABEL: Record<QueueStatusCode, string> = {
  waiting: "Menunggu",
  called: "Sedang dipanggil",
  done: "Selesai dilayani",
  cancelled: "Dibatalkan",
};

export function mapQueueStatus(dbStatus: string): QueueStatusCode {
  switch (dbStatus) {
    case "in_progress":
      return "called";
    case "completed":
      return "done";
    case "cancelled":
      return "cancelled";
    default:
      return "waiting"; // pending, confirmed, checked_in
  }
}