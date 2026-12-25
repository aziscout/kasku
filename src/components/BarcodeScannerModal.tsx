"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Flashlight, Keyboard, RefreshCw, X } from "lucide-react";

interface BarcodeScannerModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  continuous?: boolean;
  onClose: () => void;
  onDetected: (code: string) => void;
}

interface NativeBarcodeDetector {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

interface NativeBarcodeDetectorConstructor {
  new (opts?: { formats?: string[] }): NativeBarcodeDetector;
  getSupportedFormats?: () => Promise<string[]>;
}

declare global {
  interface Window {
    BarcodeDetector?: NativeBarcodeDetectorConstructor;
  }
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playBeep() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1500, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  } catch {
    // Ignore audio errors on restricted browsers
  }
}

export function BarcodeScannerModal(props: BarcodeScannerModalProps) {
  if (!props.open) return null;
  return <BarcodeScannerInner {...props} />;
}

function BarcodeScannerInner({
  title = "Scan Barcode Produk",
  subtitle = "Arahkan kamera ke garis barcode kemasan produk.",
  continuous = false,
  onClose,
  onDetected,
}: BarcodeScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const html5Ref = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(null);
  const lastScanRef = useRef<{ code: string; time: number }>({ code: "", time: 0 });
  const mountedRef = useRef(false);

  const [engine, setEngine] = useState<"native" | "fallback" | null>(null);
  const [status, setStatus] = useState<"loading" | "active" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [manualCode, setManualCode] = useState("");
  const [lastDetected, setLastDetected] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const onDetectedRef = useRef(onDetected);
  useEffect(() => {
    onDetectedRef.current = onDetected;
  }, [onDetected]);

  const stopTracksOnly = useCallback(async () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (html5Ref.current) {
      try {
        await html5Ref.current.stop();
        html5Ref.current.clear();
      } catch {
        // already stopped
      }
      html5Ref.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopAll = useCallback(async () => {
    await stopTracksOnly();
    setTorchOn(false);
    setTorchSupported(false);
  }, [stopTracksOnly]);

  const handleCode = useCallback(
    (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;
      const now = Date.now();
      if (lastScanRef.current.code === code && now - lastScanRef.current.time < 1800) {
        return;
      }
      lastScanRef.current = { code, time: now };
      playBeep();
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate(60);
      }
      setLastDetected(code);
      onDetectedRef.current(code);
      if (!continuous) {
        void stopAll();
        onClose();
      }
    },
    [continuous, onClose, stopAll]
  );

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;

    const startScanner = async () => {
      const isSecure =
        typeof window !== "undefined" &&
        (window.isSecureContext ||
          window.location.hostname === "localhost" ||
          window.location.hostname === "127.0.0.1");

      if (!isSecure) {
        if (!cancelled) {
          setStatus("error");
          setErrorMsg(
            "Browser membutuhkan koneksi HTTPS untuk membuka kamera di HP. Saat sudah deploy ke Vercel, HTTPS aktif otomatis. Untuk sementara, ketik kode barcode di bawah."
          );
        }
        return;
      }

      // Try fast native BarcodeDetector API ONLY when ean_13 is genuinely supported by the OS
      let canUseNative = false;
      if (
        typeof window !== "undefined" &&
        typeof window.BarcodeDetector === "function" &&
        typeof navigator.mediaDevices?.getUserMedia === "function"
      ) {
        try {
          if (typeof window.BarcodeDetector.getSupportedFormats === "function") {
            const formats = await window.BarcodeDetector.getSupportedFormats();
            canUseNative = formats.includes("ean_13") && formats.includes("code_128");
          } else {
            canUseNative = false;
          }
        } catch {
          canUseNative = false;
        }
      }

      if (canUseNative) {
        try {
          const detector = new window.BarcodeDetector!({
            formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"],
          });
          const stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
            audio: false,
          });
          if (cancelled || !mountedRef.current) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = stream;
          const track = stream.getVideoTracks()[0];
          const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined;
          setTorchSupported(Boolean(caps?.torch));

          const video = videoRef.current;
          if (!video) return;
          video.srcObject = stream;
          await video.play();
          setEngine("native");
          setStatus("active");

          const scanLoop = async () => {
            if (cancelled || !mountedRef.current || !videoRef.current) return;
            if (videoRef.current.readyState >= 2) {
              try {
                const results = await detector.detect(videoRef.current);
                const found = results.find((r) => r.rawValue && r.rawValue.trim().length > 0);
                if (found?.rawValue) {
                  handleCode(found.rawValue);
                }
              } catch {
                // Ignore transient frame errors
              }
            }
            rafRef.current = requestAnimationFrame(scanLoop);
          };
          rafRef.current = requestAnimationFrame(scanLoop);
          return;
        } catch (nativeErr) {
          // If permission explicitly denied, show helpful error instead of retrying fallback
          const msg = nativeErr instanceof Error ? nativeErr.message : "";
          const name = nativeErr instanceof Error ? nativeErr.name : "";
          if (name === "NotAllowedError" || name === "PermissionDeniedError") {
            setStatus("error");
            setErrorMsg(
              "Izin kamera ditolak. Aktifkan izin kamera pada pengaturan browser untuk situs ini, atau ketik barcode secara manual."
            );
            return;
          }
          if (name === "NotFoundError") {
            setStatus("error");
            setErrorMsg(
              "Kamera tidak ditemukan di perangkat ini. Anda tetap bisa mengetik atau menempel kode barcode di bawah."
            );
            return;
          }
          console.warn("[KASKU] Native BarcodeDetector fallback:", msg);
        }
      }

      // Fallback: html5-qrcode (works on iOS Safari, Firefox, older browsers)
      try {
        setEngine("fallback");
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import("html5-qrcode");
        if (cancelled || !mountedRef.current) return;

        const scanner = new Html5Qrcode("kasku-html5-qrcode-region", {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          verbose: false,
        });
        html5Ref.current = scanner;

        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 15,
            videoConstraints: {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          },
          (decodedText) => {
            if (!cancelled) handleCode(decodedText);
          },
          () => {
            // frame without barcode
          }
        );

        if (cancelled || !mountedRef.current) {
          await scanner.stop().catch(() => {});
          scanner.clear();
          return;
        }
        setStatus("active");
      } catch (err) {
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || String(err).includes("Permission")) {
          setErrorMsg(
            "Izin kamera ditolak. Berikan izin kamera di browser atau masukkan kode barcode manual."
          );
        } else {
          setErrorMsg(
            "Kamera tidak dapat diakses saat ini. Pastikan tidak dipakai aplikasi lain, atau masukkan kode barcode manual."
          );
        }
        setStatus("error");
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      mountedRef.current = false;
      void stopTracksOnly();
    };
  }, [retryKey, handleCode, stopTracksOnly]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    const code = manualCode.trim();
    setManualCode("");
    handleCode(code);
  };

  return (
    <div className="no-print fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex max-h-[95vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Camera className="h-5 w-5 text-teal-700" />
              {title}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              void stopAll();
              onClose();
            }}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup scanner"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Camera Viewport */}
        <div className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden bg-slate-900">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`h-full w-full object-cover ${engine === "native" ? "block" : "hidden"}`}
          />
          <div
            id="kasku-html5-qrcode-region"
            className={`h-full w-full ${engine === "fallback" ? "block" : "hidden"}`}
          />

          {/* Animated Targeting Reticle & Laser Scanline (for both Native & Fallback engines) */}
          {status === "active" && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <div className="relative h-36 w-[80%] max-w-[300px] rounded-2xl border-2 border-emerald-400/90 shadow-[0_0_0_9999px_rgba(15,23,42,0.42)]">
                <div className="animate-scanline absolute inset-x-3 h-0.5 rounded-full bg-emerald-400 shadow-[0_0_14px_2px_rgba(52,211,153,0.95)]" />
                <span className="absolute -left-1 -top-1 h-6 w-6 rounded-tl-xl border-l-4 border-t-4 border-white" />
                <span className="absolute -right-1 -top-1 h-6 w-6 rounded-tr-xl border-r-4 border-t-4 border-white" />
                <span className="absolute -bottom-1 -left-1 h-6 w-6 rounded-bl-xl border-b-4 border-l-4 border-white" />
                <span className="absolute -bottom-1 -right-1 h-6 w-6 rounded-br-xl border-b-4 border-r-4 border-white" />
              </div>
              <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-slate-900/75 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                Mendeteksi barcode...
              </span>
            </div>
          )}

          {/* Torch Button */}
          {status === "active" && torchSupported && (
            <button
              type="button"
              onClick={toggleTorch}
              className={`absolute right-3 top-3 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold shadow-md transition-colors ${
                torchOn ? "bg-amber-400 text-slate-950" : "bg-slate-900/70 text-white"
              }`}
            >
              <Flashlight className="h-3.5 w-3.5" />
              {torchOn ? "Lampu Nyala" : "Lampu"}
            </button>
          )}

          {/* Continuous Scan Feedback */}
          {continuous && lastDetected && status === "active" && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-emerald-600/95 px-3.5 py-1 text-xs font-bold text-white shadow-lg">
              Terbaca: {lastDetected}
            </div>
          )}

          {/* Loading state */}
          {status === "loading" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900 text-white">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
              <p className="text-xs font-medium text-slate-200">Menyiapkan kamera...</p>
            </div>
          )}

          {/* Error state */}
          {status === "error" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-900 px-6 text-center text-white">
              <Camera className="h-10 w-10 text-slate-400" />
              <p className="text-xs leading-relaxed text-slate-200">{errorMsg}</p>
              <button
                type="button"
                onClick={() => setRetryKey((k) => k + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-500"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Coba Buka Kamera Lagi
              </button>
            </div>
          )}
        </div>

        {/* Manual Barcode Input */}
        <form onSubmit={handleManualSubmit} className="space-y-2.5 bg-slate-50 px-5 py-4">
          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Keyboard className="h-3.5 w-3.5 text-slate-500" />
            Input Barcode Manual (jika buram / tanpa kamera)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Contoh: 8991002101011"
              className="h-11 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
              inputMode="text"
            />
            <button
              type="submit"
              className="h-11 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white transition-colors hover:bg-teal-800 active:scale-[0.98]"
            >
              Pakai
            </button>
          </div>
          {continuous && (
            <button
              type="button"
              onClick={() => {
                void stopAll();
                onClose();
              }}
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              Selesai Scan
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
