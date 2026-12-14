import { notFound } from "next/navigation";
import Specimen from "./specimen";
export default function Page() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <Specimen />;
}
