import { notFound } from "next/navigation";
import { getRoom } from "@/lib/store/squad-store";
import { ConfirmPanel } from "@/components/ConfirmPanel";

export const dynamic = "force-dynamic";

export default async function ConfirmPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const room = await getRoom(id);
  if (!room) notFound();
  return (
    <ConfirmPanel
      initialRoom={room}
      upiVpa={process.env.UPI_DEMO_VPA ?? "squadtreat@upi"}
    />
  );
}
