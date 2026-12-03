// Operator (WebRTC) kanalining Asterisk'ka kelayotgan ovozini tekislash.
// Operator interneti (Wi-Fi, filial kanali) paketlarni notekis yetkazadi (jitter);
// Asterisk'da jitter-bufer bo'lmasa paketlar provayderga ham notekis ketadi va mijoz
// operator ovozini uzilib eshitadi. JITTERBUFFER() kanalning o'qish tomoniga bufer qo'yadi.

const OPERATOR_CHANNEL = /^PJSIP\/glive\d+-/i;
const OFF_VALUES = new Set(["off", "0", "false", "no", "disabled"]);
const ACTION_PREFIX = "jb-";

/** @param {string | undefined} raw ASTERISK_JITTERBUFFER qiymati */
export function jitterBufferMode(raw) {
  const v = String(raw ?? "").trim().toLowerCase();
  if (OFF_VALUES.has(v)) return "off";
  return v === "fixed" ? "fixed" : "adaptive";
}

/**
 * Newchannel hodisasi operator kanaliga tegishli bo'lsa, AMI Setvar amalini qaytaradi.
 * @param {Record<string, string>} ev
 * @param {"adaptive" | "fixed" | "off"} mode
 * @returns {[string, string][] | null}
 */
export function jitterBufferAction(ev, mode) {
  if (mode === "off" || ev.Event !== "Newchannel" || !ev.Uniqueid) return null;
  if (!OPERATOR_CHANNEL.test(String(ev.Channel || ""))) return null;
  return [
    ["Action", "Setvar"],
    ["Channel", ev.Channel],
    ["Variable", `JITTERBUFFER(${mode})`],
    ["Value", "default"],
    ["ActionID", `${ACTION_PREFIX}${ev.Uniqueid}`],
  ];
}

/** @param {Record<string, string>} msg */
export function isJitterBufferReply(msg) {
  return Boolean(msg.Response) && String(msg.ActionID || "").startsWith(ACTION_PREFIX);
}
