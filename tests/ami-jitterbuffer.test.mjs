import { test } from "node:test";
import assert from "node:assert/strict";
import { jitterBufferMode, jitterBufferAction, isJitterBufferReply } from "../scripts/lib/ami-jitterbuffer.mjs";

test("mode defaults to adaptive when env is unset or empty", () => {
  assert.equal(jitterBufferMode(undefined), "adaptive");
  assert.equal(jitterBufferMode(""), "adaptive");
  assert.equal(jitterBufferMode("  "), "adaptive");
});

test("mode accepts fixed/adaptive and off-like values, case-insensitive", () => {
  assert.equal(jitterBufferMode("FIXED"), "fixed");
  assert.equal(jitterBufferMode("adaptive"), "adaptive");
  for (const v of ["off", "0", "false", "no", "disabled"]) assert.equal(jitterBufferMode(v), "off");
});

test("unknown mode falls back to adaptive instead of sending garbage to Asterisk", () => {
  assert.equal(jitterBufferMode("turbo"), "adaptive");
});

test("builds a Setvar action for an operator WebRTC channel", () => {
  const ev = { Event: "Newchannel", Channel: "PJSIP/glive6-0000a1b2", Uniqueid: "1764770000.42" };
  assert.deepEqual(jitterBufferAction(ev, "adaptive"), [
    ["Action", "Setvar"],
    ["Channel", "PJSIP/glive6-0000a1b2"],
    ["Variable", "JITTERBUFFER(adaptive)"],
    ["Value", "default"],
    ["ActionID", "jb-1764770000.42"],
  ]);
});

test("skips trunk, relay and local channels (only the operator leg is dejittered)", () => {
  for (const ch of ["PJSIP/gl-trunk-00000001", "PJSIP/gl-relay-a-00000002", "Local/s@gl-build-dial-00000003;1", "PJSIP/glive-00000004", ""]) {
    assert.equal(jitterBufferAction({ Event: "Newchannel", Channel: ch, Uniqueid: "1.1" }, "adaptive"), null, ch);
  }
});

test("returns null when disabled, for other events, or without a unique id", () => {
  const ev = { Event: "Newchannel", Channel: "PJSIP/glive3-00000010", Uniqueid: "2.2" };
  assert.equal(jitterBufferAction(ev, "off"), null);
  assert.equal(jitterBufferAction({ ...ev, Event: "Hangup" }, "adaptive"), null);
  assert.equal(jitterBufferAction({ ...ev, Uniqueid: "" }, "adaptive"), null);
});

test("recognises only replies to our own Setvar actions", () => {
  assert.equal(isJitterBufferReply({ Response: "Success", ActionID: "jb-2.2" }), true);
  assert.equal(isJitterBufferReply({ Response: "Error", ActionID: "jb-2.2", Message: "No such channel" }), true);
  assert.equal(isJitterBufferReply({ Response: "Success", ActionID: "login" }), false);
  assert.equal(isJitterBufferReply({ Event: "Newchannel", ActionID: "jb-2.2" }), false);
});
