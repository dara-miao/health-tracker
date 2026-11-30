import { describe, expect, it } from "vitest";
import { foodName, patterns, type LoggedFood } from "../src/patterns";
import type { Player } from "../src/db";

const me: Player = {
  id: 1, name: "Dara", poke_api_key: null, goal_type: "cut", calorie_target: 1500, protein_target: 110,
  fat_target: 45, carb_target: 170, workout_target: 3, sugar_target: 20, fiber_target: 25, sodium_target: 1900, sat_fat_target: null,
  iron_target: 18, water_target: 70, goal_weight_lb: null, pending_bed_at: null,
};
const day = (n: number) => `2026-11-0${n}`;
const food = (d: string, description: string, sodium_mg: number, iron_mg: number, sat_fat_g = 0): LoggedFood => ({ day: d, description, sodium_mg, sat_fat_g, iron_mg, fiber_g: 0, added_sugar_g: 0 });

describe("foodName", () => {
  it("groups the same food logged different ways", () => {
    expect(foodName("1/2 cup lowfat cottage cheese (Good Culture)")).toBe("cottage cheese");
    expect(foodName("1 scoop whey in water")).toBe("protein shakes");
    expect(foodName("Fairlife Core Power shake")).toBe("protein shakes");
    expect(foodName("1 cup nonfat Greek yogurt with berries")).toBe("Greek yogurt");
    expect(foodName("2 large eggs scrambled")).toBe("eggs");
    expect(foodName("1/4 tsp Lawry's seasoned salt")).toBe("salty seasoning");
    expect(foodName("3 oz grilled shrimp")).toBe("grilled shrimp");
  });
});

describe("patterns", () => {
  // A week of the same staples: lots of sodium from cottage cheese, almost no iron.
  const foods = [1, 2, 3, 4, 5, 6, 7].flatMap((n) => [
    food(day(n), "1 cup cottage cheese", 900, 0.2),
    food(day(n), "Greek yogurt with berries", 80, 0.1),
    food(day(n), "protein shake", 150, 0.5 - 0.1),
    food(day(n), "can of tuna", 300, 1.1),
    food(day(n), "1/4 tsp seasoned salt", 400, 0),
  ]);
  const days = [1, 2, 3, 4, 5, 6, 7].map(() => ({ calories: 1400, protein: 115, fat: 40, carbs: 100, foodCount: 5, fiber: 6, iron: 2, sodium: 1830 + 400, addedSugar: 5, water: 60, sleepMinutes: null, wakeAt: null }));
  const { notes: out, swaps } = patterns(me, days, foods);

  it("leads with what's furthest off, and names their own foods", () => {
    expect(out).toHaveLength(3);
    expect(out[0]).toMatch(/^Iron has averaged 2 mg a day over the last 7 days, against 18\. Your go-tos \(cottage cheese, Greek yogurt, and protein shakes\) have almost none\./);
    expect(out[0]).toMatch(/add lentils, lean beef, and spinach/);
    expect(out.join(" ")).toMatch(/Fiber has averaged 6 g/);
    expect(out.join(" ")).toMatch(/same 5 foods/);
  });
  it("names the biggest sodium sources with a swap", () => {
    const sodium = patterns({ ...me, iron_target: null, fiber_target: null }, days, foods).notes.find((t) => t.startsWith("Sodium"))!;
    expect(sodium).toMatch(/Most of it is from cottage cheese and salty seasoning\. Try low-sodium or no-salt-added cottage cheese instead of regular cottage cheese/);
  });
  it("names concrete grocery swaps for their staples, aimed at what's low", () => {
    expect(swaps).toHaveLength(3);
    expect(swaps).toContainEqual({ from: "cottage cheese", to: "edamame", why: "more iron and more fiber" });
    expect(swaps).toContainEqual({ from: "protein shakes", to: "Cream of Wheat made with water, protein powder stirred in", why: "more iron" });
    expect(swaps.map((x) => x.from)).toContain("tuna");
  });
  it("picks the swap for the gap that's actually there", () => {
    // Only sodium is off: cottage cheese should go low-sodium, not edamame.
    const salty = days.map((d) => ({ ...d, iron: 20, fiber: 30, fat: 50 }));
    const s = patterns(me, salty, foods).swaps;
    expect(s).toContainEqual({ from: "salty seasoning", to: "salt-free seasoning blends", why: "less sodium" });
    expect(s).toContainEqual({ from: "cottage cheese", to: "low-sodium cottage cheese", why: "less sodium" });
  });
  it("names the biggest saturated fat sources with a swap, and aims grocery swaps at it", () => {
    const rich = [1, 2, 3, 4, 5, 6, 7].flatMap((n) => [
      food(day(n), "2 oz cheddar cheese", 350, 0.2, 10),
      food(day(n), "1 tbsp salted butter", 90, 0, 7),
      food(day(n), "4 oz chicken breast", 80, 0.6, 1),
    ]);
    const ok = days.map((d) => ({ ...d, iron: 20, fiber: 30, fat: 50, sodium: 1200, addedSugar: 5, satFat: 26 }));
    const pat = patterns({ ...me, sat_fat_target: 17 }, ok, rich);
    expect(pat.notes[0]).toBe("Saturated fat has averaged 26 g a day, over your 17 g limit. Most of it is from cheese and butter. Try part-skim mozzarella or a smaller amount of a strong cheese like parmesan instead of cheese and olive or avocado oil instead of butter.");
    expect(pat.swaps).toContainEqual({ from: "butter", to: "olive or avocado oil", why: "less saturated fat" });
    expect(pat.swaps).toContainEqual({ from: "cheese", to: "avocado", why: "less saturated fat" });
  });
  it("says nothing until there are a few days of food", () => {
    expect(patterns(me, days.slice(0, 2), foods)).toEqual({ notes: [], swaps: [] });
  });
});
