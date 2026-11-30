import { describe, expect, it } from "vitest";
import { eveningNudge, goalLine, ironWaterLine, satFatLine, sodiumLine, statusLines, sugarLine, wakeLine } from "../src/game";
import type { Env, Player } from "../src/db";

const env = {
  GAME_TZ: "America/Los_Angeles", SLEEP_TARGET_HOURS: "7", CUT_FLOOR_CALORIES: "1200",
  WAKE_WEEKDAY: "08:30", WAKE_WEEKEND: "10:30", WAKE_GRACE_MINUTES: "10",
} as Env;
const dara: Player = {
  id: 1, name: "Dara", poke_api_key: null, goal_type: "cut", calorie_target: 1700, protein_target: 120,
  fat_target: 45, carb_target: 170, workout_target: 2, sugar_target: null, fiber_target: null, sodium_target: null, sat_fat_target: null, iron_target: null, water_target: null, goal_weight_lb: 120, pending_bed_at: null,
};
const stats = (calories: number) => ({ calories, protein: 50, fat: 20, carbs: 100, foodCount: 2, sleepMinutes: null, wakeAt: null });

describe("statusLines", () => {
  it("doesn't mark a cut day under the floor as failed while it's still going", () => {
    expect(statusLines(env, dara, stats(458), "2026-09-30")[0]).toBe("🔥 458 / ≤1,700 cal (1,242 left)");
  });
  it("does in the final recap", () => {
    expect(statusLines(env, dara, stats(900), "2026-09-30", { final: true })[0]).toBe("🔥 900 / ≤1,700 cal ❌ (under the 1,200 floor)");
  });
  it("lists the unscored aims in the goal", () => {
    expect(goalLine(dara)).toMatch(/fat at least 45g, carbs about 170g/);
  });
  it("flags low fat", () => {
    expect(statusLines(env, dara, stats(1500), "2026-09-30")[2]).toBe("🥑 20g / 45g fat (low) · 🍞 100g / ~170g carbs");
  });
});

describe("wakeLine", () => {
  it("shows on time, late, and missing", () => {
    expect(wakeLine(env, "2026-09-30", "2026-09-30T15:22:00Z")).toBe("⏰ up at 8:22 AM ✅");
    expect(wakeLine(env, "2026-09-30", "2026-09-30T16:05:00Z")).toBe("⏰ up at 9:05 AM ❌ (35 min late; up by 8:30 AM, 10 min grace)");
    expect(wakeLine(env, "2026-10-03", null)).toBe("⏰ no wake-up logged (up by 10:30 AM, 10 min grace)");
  });
});

describe("sugar", () => {
  const tracking = { ...dara, sugar_target: 25 };
  it("splits added and natural, and flags going over", () => {
    expect(sugarLine(tracking, { ...stats(1500), sugar: 40, addedSugar: 30 })).toBe("🍬 40g sugar: 30g added / 25g max (over), 10g natural");
  });
  it("only shows when it's tracked", () => {
    const s = { ...stats(1500), sugar: 20, addedSugar: 5 };
    expect(statusLines(env, dara, s, "2026-09-30").join("\n")).not.toMatch(/sugar/);
    expect(statusLines(env, tracking, s, "2026-09-30").join("\n")).toMatch(/5g added/);
    expect(goalLine(tracking)).toMatch(/added sugar at most 25g/);
  });
});

describe("sodium", () => {
  const tracking = { ...dara, sodium_target: 1900 };
  it("shows the total against the limit, and flags the 2,300mg risk line separately", () => {
    expect(sodiumLine(tracking, { ...stats(1500), sodium: 1200 })).toBe("🧂 1,200mg / 1,900mg sodium");
    expect(sodiumLine(tracking, { ...stats(1500), sodium: 2100 })).toBe("🧂 2,100mg / 1,900mg sodium (over)");
    expect(sodiumLine(tracking, { ...stats(1500), sodium: 2650 })).toBe("🧂 2,650mg / 1,900mg sodium (over, past the 2,300mg risk line)");
    expect(sodiumLine(tracking, stats(1500))).toBe("🧂 no sodium estimates yet today (max 1,900mg)");
  });
  it("only shows when tracking", () => {
    const s = { ...stats(1500), sodium: 900 };
    expect(statusLines(env, dara, s, "2026-09-30").join("\n")).not.toMatch(/sodium/);
    expect(statusLines(env, tracking, s, "2026-09-30").join("\n")).toMatch(/900mg \/ 1,900mg sodium/);
    expect(goalLine(tracking)).toMatch(/sodium at most 1,900mg/);
  });
});

describe("saturated fat", () => {
  const tracking = { ...dara, sat_fat_target: 19 };
  it("shows grams against the limit with the share of calories", () => {
    expect(satFatLine(tracking, { ...stats(1500), satFat: 12.5 })).toBe("🧈 12.5g / 19g saturated fat (8% of calories)");
    expect(satFatLine(tracking, { ...stats(1500), satFat: 24 })).toBe("🧈 24g / 19g saturated fat (14% of calories, over)");
    expect(satFatLine(tracking, stats(1500))).toBe("🧈 no saturated fat estimates yet today (max 19g)");
  });
  it("only shows when tracking", () => {
    const s = { ...stats(1500), satFat: 10 };
    expect(statusLines(env, dara, s, "2026-09-30").join("\n")).not.toMatch(/saturated/);
    expect(statusLines(env, tracking, s, "2026-09-30").join("\n")).toMatch(/10g \/ 19g saturated fat/);
    expect(goalLine(tracking)).toMatch(/saturated fat at most 19g/);
  });
});

describe("iron and water", () => {
  it("shows both against their targets", () => {
    const p = { ...dara, iron_target: 18, water_target: 70 };
    expect(ironWaterLine(p, { ...stats(1500), iron: 9.5, water: 48 })).toBe("🩸 9.5 / 18mg iron · 💧 48 / 70 oz water");
    expect(ironWaterLine(dara, stats(1500))).toBe("🩸 no iron estimates yet · 💧 0 oz water");
  });
});
