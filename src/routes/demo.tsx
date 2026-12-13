import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/Logo";
import { startDemo } from "@/features/demo/seed";
import { Captcha, captchaOn } from "@/components/Captcha";

export const Route = createFileRoute("/demo")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Try the demo — Daily" },
      {
        name: "description",
        content:
          "Open Daily with sample data: a training plan, a stocked kitchen and recipes. No sign-up.",
      },
    ],
  }),
  component: DemoPage,
});

/** "Try demo": makes a throwaway account with sample data and opens the app. */
function DemoPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState("Getting things ready…");
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    if (captchaOn() && !captchaToken) {
      setStep("Checking you're not a bot…");
      return;
    }
    started.current = true;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        void navigate({ to: "/home", replace: true });
        return;
      }
      try {
        await startDemo(setStep, captchaToken ?? undefined);
        qc.clear();
        void navigate({ to: "/home", replace: true });
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not start the demo");
      }
    })();
  }, [navigate, qc, captchaToken]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-[#0E0E0E] px-6 text-center text-white">
      <Logo skin="widgets" className="text-white" />
      {error ? (
        <>
          <p className="max-w-sm text-[#B0B0B5]">{error}</p>
          <Link
            to="/auth"
            className="press rounded-full bg-[#F05A28] px-6 py-3 font-semibold text-[#0E0E0E]"
          >
            Create a free account
          </Link>
        </>
      ) : (
        <>
          <div className="h-1.5 w-48 overflow-hidden rounded-full bg-[#2a2a2e]" aria-hidden="true">
            <div className="h-full w-1/3 animate-[demo-bar_1.2s_ease-in-out_infinite] rounded-full bg-[#F05A28]" />
          </div>
          <p className="text-[#B0B0B5]" role="status" aria-live="polite">
            {step}
          </p>
          {!started.current && <Captcha onToken={setCaptchaToken} className="w-72" />}
        </>
      )}
    </main>
  );
}
