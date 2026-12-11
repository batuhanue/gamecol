import { notFound } from "next/navigation";
import OpticalLab from "@/components/optical/lab";
export const dynamic = "force-dynamic";
export default function Page() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <OpticalLab />;
}
