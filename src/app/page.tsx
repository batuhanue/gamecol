import Gamecol from "@/components/gamecol";
export default function Page() {
  return (
    <Gamecol
      liveOnly={process.env.VERCEL === "1" || !!process.env.LUDEX_AUTH_URL}
    />
  );
}
