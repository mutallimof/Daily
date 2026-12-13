import { useEffect, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { setFeedback, useFeedbackSetting } from "@/lib/feedback";

/** Sounds and vibration: both off until you turn them on. */
export function FeedbackSettings() {
  const sound = useFeedbackSetting("sound");
  const haptics = useFeedbackSetting("haptics");
  const [canVibrate, setCanVibrate] = useState(false);
  useEffect(() => setCanVibrate("vibrate" in navigator), []);
  return (
    <section
      data-pet-perch
      className="space-y-2 rounded-3xl bg-card p-4 text-card-foreground"
      aria-label="Sound and feel"
    >
      <h2 className="text-lg">Sound & feel</h2>
      <label className="flex items-center justify-between gap-3 rounded-2xl bg-secondary/60 p-3 text-sm">
        <span>
          <span className="block font-semibold">Sounds</span>
          <span className="block text-xs text-muted-foreground">
            Soft blips for sets, timers, cooking and your avatar.
          </span>
        </span>
        <Switch
          checked={sound}
          onCheckedChange={(v) => setFeedback("sound", v)}
          aria-label="Sounds"
        />
      </label>
      {canVibrate && (
        <label className="flex items-center justify-between gap-3 rounded-2xl bg-secondary/60 p-3 text-sm">
          <span>
            <span className="block font-semibold">Vibration</span>
            <span className="block text-xs text-muted-foreground">
              A short buzz when you finish a set or a timer ends.
            </span>
          </span>
          <Switch
            checked={haptics}
            onCheckedChange={(v) => setFeedback("haptics", v)}
            aria-label="Vibration"
          />
        </label>
      )}
    </section>
  );
}
