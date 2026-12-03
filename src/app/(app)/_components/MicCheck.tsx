"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Locale } from "@/lib/constants";
import { tr } from "@/lib/tr";
import { cn } from "@/lib/cn";
import { Icon } from "./Icon";

const MIC_KEY = "gl-softphone-mic";

export function storedMicId(): string {
  try { return localStorage.getItem(MIC_KEY) || ""; } catch { return ""; }
}

export function micConstraints(): MediaTrackConstraints {
  const id = storedMicId();
  return {
    ...(id ? { deviceId: { ideal: id } } : {}),
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
    channelCount: 1,
  };
}

export const isBluetoothLabel = (label: string) => /bluetooth|hands-?free|airpods|\bbuds\b|\bbt\b/i.test(label);

type Dev = { id: string; label: string };

export default function MicCheck({ locale }: { locale: Locale }) {
  const L = (uz: string, ru: string, en: string, de: string) => tr(locale, { uz, ru, en, de });
  const [devices, setDevices] = useState<Dev[]>([]);
  const [selected, setSelected] = useState("");
  const [label, setLabel] = useState("");
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "recording" | "playing">("idle");
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const playRef = useRef<HTMLAudioElement | null>(null);

  const stop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
  }, []);

  const start = useCallback(async (deviceId: string) => {
    stop();
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
      streamRef.current = stream;
      const track = stream.getAudioTracks()[0];
      setLabel(track?.label ?? "");
      const list = (await navigator.mediaDevices.enumerateDevices())
        .filter((d) => d.kind === "audioinput" && d.deviceId !== "communications")
        .map((d, i) => ({ id: d.deviceId, label: d.label || `${L("Mikrofon", "Микрофон", "Microphone", "Mikrofon")} ${i + 1}` }));
      setDevices(list);
      const activeId = track?.getSettings().deviceId ?? deviceId;
      setSelected(list.some((d) => d.id === deviceId) ? deviceId : activeId ?? "");
      const Ctx = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
      const ctx = new Ctx();
      ctxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      const tick = () => {
        analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length);
        setLevel((prev) => Math.max(Math.min(1, rms * 4), prev * 0.85));
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setError(L("Mikrofonni ochib bo'lmadi. Brauzerda mikrofonga ruxsat bering.", "Не удалось открыть микрофон. Разрешите доступ к микрофону в браузере.", "Could not open the microphone. Allow microphone access in the browser.", "Mikrofon konnte nicht geöffnet werden. Mikrofonzugriff im Browser erlauben."));
    }
  }, [stop, locale]);

  useEffect(() => {
    void start(storedMicId());
    return () => { stop(); playRef.current?.pause(); };
  }, []);

  const choose = (id: string) => {
    try { localStorage.setItem(MIC_KEY, id); } catch {}
    setSelected(id);
    void start(id);
  };

  const testRecord = () => {
    const stream = streamRef.current;
    if (!stream || phase !== "idle" || typeof MediaRecorder === "undefined") return;
    const rec = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
      const a = new Audio(url);
      playRef.current = a;
      setPhase("playing");
      a.onended = () => { setPhase("idle"); URL.revokeObjectURL(url); };
      a.play().catch(() => { setPhase("idle"); URL.revokeObjectURL(url); });
    };
    setPhase("recording");
    rec.start();
    setTimeout(() => { try { rec.stop(); } catch { setPhase("idle"); } }, 4000);
  };

  const bt = isBluetoothLabel(label);
  const quiet = level < 0.02;

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-500">{L("Mikrofon", "Микрофон", "Microphone", "Mikrofon")}</label>
        <select
          value={selected}
          onChange={(e) => choose(e.target.value)}
          className="h-10 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-slate-100 outline-none focus:border-emerald-500/50"
        >
          {devices.length === 0 && <option value="">—</option>}
          {devices.map((d) => <option key={d.id} value={d.id} className="bg-[#0f1b2e]">{d.label}</option>)}
        </select>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between text-[11px] text-slate-500">
          <span>{L("Ovoz darajasi — gapirib ko'ring", "Уровень звука — скажите что-нибудь", "Input level — say something", "Pegel — sprechen Sie")}</span>
          <Icon name="mic" className="h-3.5 w-3.5" />
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
          <div
            className={cn("h-full rounded-full transition-[width] duration-75", level > 0.85 ? "bg-rose-500" : level > 0.08 ? "bg-emerald-400" : "bg-amber-400")}
            style={{ width: `${Math.round(level * 100)}%` }}
          />
        </div>
      </div>

      {bt && (
        <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-200">
          {L(
            "Bluetooth naushnik tanlangan. Qo'ng'iroqda u ovozni juda siqadi — mijozga shovqinli va bo'g'iq eshitiladi. Simli (USB yoki 3.5 mm) mikrofon ishlating.",
            "Выбрана Bluetooth-гарнитура. В звонке она сильно сжимает звук — клиент слышит шум и глухой голос. Используйте проводной (USB или 3.5 мм) микрофон.",
            "A Bluetooth headset is selected. During calls it compresses audio heavily, so the customer hears noise and a muffled voice. Use a wired (USB or 3.5 mm) microphone.",
            "Ein Bluetooth-Headset ist gewählt. Im Anruf komprimiert es den Ton stark — der Kunde hört Rauschen und eine dumpfe Stimme. Verwenden Sie ein kabelgebundenes (USB oder 3,5 mm) Mikrofon.",
          )}
        </p>
      )}

      <button
        type="button"
        onClick={testRecord}
        disabled={!streamRef.current || phase !== "idle"}
        className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white/[0.08] text-sm font-semibold text-slate-100 transition hover:bg-white/[0.14] disabled:opacity-60"
      >
        <Icon name={phase === "playing" ? "headphones" : "mic"} className="h-4 w-4" />
        {phase === "recording"
          ? L("Yozilmoqda… gapiring (4 s)", "Запись… говорите (4 с)", "Recording… speak (4 s)", "Aufnahme… sprechen (4 s)")
          : phase === "playing"
            ? L("Ovozingiz eshittirilmoqda", "Воспроизводится ваш голос", "Playing your voice", "Ihre Stimme wird abgespielt")
            : L("O'zimni eshitib ko'rish", "Послушать себя", "Hear yourself", "Sich selbst anhören")}
      </button>

      <p className="text-[11px] leading-relaxed text-slate-500">
        {quiet && !error
          ? L("Ovoz juda past chiqyapti. Mikrofon to'g'ri tanlanganini tekshiring.", "Звук очень тихий. Проверьте, правильно ли выбран микрофон.", "The level is very low. Check that the right microphone is selected.", "Der Pegel ist sehr niedrig. Prüfen Sie die Mikrofonauswahl.")
          : L("Tanlangan mikrofon keyingi qo'ng'iroqlarda ishlatiladi.", "Выбранный микрофон будет использоваться в следующих звонках.", "The selected microphone is used for your next calls.", "Das gewählte Mikrofon wird für die nächsten Anrufe verwendet.")}
      </p>
      {error && <p className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-300">{error}</p>}
    </div>
  );
}
