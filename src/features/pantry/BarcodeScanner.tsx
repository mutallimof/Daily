import { useEffect, useRef, useState } from "react";
import { ScanBarcode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { feedback } from "@/lib/feedback";
import { isBarcode, lookupBarcode, type ScannedProduct } from "./barcode";

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/**
 * Scans a product barcode with the camera (the browser's own detector where there is one, else ZXing) and looks it
 * up on Open Food Facts. The code can also be typed.
 */
export function BarcodeScanner({
  onFound,
  onClose,
}: {
  onFound: (p: ScannedProduct) => void;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState<"starting" | "on" | "off">("starting");
  const done = useRef(false);

  async function find(raw: string) {
    if (done.current || !isBarcode(raw)) return;
    done.current = true;
    setBusy(true);
    feedback("tap");
    try {
      const p = await lookupBarcode(raw);
      if (p) {
        feedback("done");
        onFound(p);
        return;
      }
      toast.message("Not in Open Food Facts yet", {
        description: `Barcode ${raw}: type the name yourself.`,
      });
      onClose();
    } catch {
      toast.error("Could not look it up. Are you online?");
      done.current = false;
    } finally {
      setBusy(false);
    }
  }
  const findRef = useRef(find);
  findRef.current = find;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = () => {};
    let alive = true;
    (async () => {
      try {
        const v = video.current;
        if (!v || !navigator.mediaDevices?.getUserMedia) throw new Error("no camera");
        const BD = (
          window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }
        ).BarcodeDetector;
        if (BD) {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: "environment" },
          });
          if (!alive) return;
          v.srcObject = stream;
          await v.play();
          setCamera("on");
          const det = new BD({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
          const t = window.setInterval(async () => {
            const hits = await det.detect(v).catch(() => []);
            if (hits[0]) void findRef.current(hits[0].rawValue);
          }, 350);
          stop = () => window.clearInterval(t);
        } else {
          const { BrowserMultiFormatReader } = await import("@zxing/browser");
          if (!alive) return;
          const reader = new BrowserMultiFormatReader();
          const controls = await reader.decodeFromConstraints(
            { video: { facingMode: "environment" } },
            v,
            (res) => {
              if (res) void findRef.current(res.getText());
            },
          );
          setCamera("on");
          stop = () => controls.stop();
        }
      } catch {
        if (alive) setCamera("off");
      }
    })();
    return () => {
      alive = false;
      stop();
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanBarcode className="h-5 w-5" aria-hidden="true" /> Scan a barcode
          </DialogTitle>
          <DialogDescription>
            Point the camera at the barcode. Product names come from Open Food Facts.
          </DialogDescription>
        </DialogHeader>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-black">
          <video ref={video} className="h-full w-full object-cover" muted playsInline />
          {camera === "on" && (
            <div className="pointer-events-none absolute inset-x-8 top-1/2 h-0.5 -translate-y-1/2 animate-pulse bg-[#F05A28] shadow-[0_0_12px_#F05A28]" />
          )}
          {camera !== "on" && (
            <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-white/80">
              {camera === "starting"
                ? "Starting the camera…"
                : "No camera here. Type the numbers under the barcode instead."}
            </p>
          )}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void find(code.trim());
          }}
        >
          <Input
            aria-label="Barcode number"
            inputMode="numeric"
            placeholder="4000417025005"
            className="h-11"
            value={code}
            onChange={(e) => {
              done.current = false;
              setCode(e.target.value.replace(/\D/g, ""));
            }}
          />
          <Button className="h-11" type="submit" disabled={busy || !isBarcode(code)}>
            {busy ? "Looking…" : "Look up"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
