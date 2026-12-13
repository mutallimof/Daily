import { forwardRef, useImperativeHandle, useRef } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";

/**
 * The bot check (Cloudflare Turnstile) for sign-in, sign-up, password reset and the demo. It shows only when
 * VITE_TURNSTILE_SITE_KEY is set; Supabase checks the token once "CAPTCHA protection" is on in its dashboard.
 * Turn on the Supabase side only after a deploy that has the site key, or sign-in stops working.
 */
export const CAPTCHA_SITE_KEY =
  (import.meta.env["VITE_TURNSTILE_SITE_KEY"] as string | undefined) || "";
export const captchaOn = () => CAPTCHA_SITE_KEY !== "";

export type CaptchaHandle = { reset: () => void };

export const Captcha = forwardRef<
  CaptchaHandle,
  { onToken: (token: string | null) => void; className?: string }
>(function Captcha({ onToken, className }, ref) {
  const widget = useRef<TurnstileInstance>(null);
  useImperativeHandle(ref, () => ({
    // tokens work once: get a fresh one after every attempt
    reset: () => {
      onToken(null);
      widget.current?.reset();
    },
  }));
  if (!captchaOn()) return null;
  return (
    <div className={className}>
      <Turnstile
        ref={widget}
        siteKey={CAPTCHA_SITE_KEY}
        options={{ theme: "dark", size: "flexible" }}
        onSuccess={(t) => onToken(t)}
        onExpire={() => onToken(null)}
        onError={() => onToken(null)}
      />
    </div>
  );
});
