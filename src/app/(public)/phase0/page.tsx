import { Phase0Panel } from "@/components/ui/phase0-panel";

export default function Phase0Page() {
  return (
    <main
      id="main"
      tabIndex={-1}
      className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-10"
    >
      <div>
        <p className="text-sm uppercase tracking-[0.16em] text-muted">
          Local proofs
        </p>
        <h1 className="mt-2 text-3xl text-ink">Phase 0</h1>
        <p className="mt-2 max-w-2xl text-muted">
          These checks run on this machine. Razorpay and SMTP stay blocked until
          keys are added. Successful live payments are never simulated.
        </p>
      </div>
      <Phase0Panel />
    </main>
  );
}
