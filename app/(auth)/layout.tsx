import { FlowProLogo } from "@/components/brand/logo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#eef4ff] via-[#f6f8fc] to-white flex flex-col justify-between p-4 sm:p-8">
      <div className="mx-auto w-full max-w-6xl">
        <FlowProLogo />
      </div>
      <main className="mx-auto my-8 w-full max-w-md">{children}</main>
      <footer className="mx-auto w-full max-w-6xl text-center text-xs text-[#758198]">
        FlowPro AI Business Automation Platform · Company-isolated & encrypted sessions
      </footer>
    </div>
  );
}
