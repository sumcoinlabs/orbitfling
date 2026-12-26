import { describe, expect, it } from "vitest";
import { SAVE_KEY, defaultSave, loadSave, sanitizeSave, writeSave } from "./save";

class MemoryStorage implements Pick<Storage, "getItem" | "setItem"> {
  private data = new Map<string, string>();

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

describe("save logic", () => {
  it("returns defaults when storage is empty or corrupt", () => {
    const storage = new MemoryStorage();
    expect(loadSave(storage)).toEqual(defaultSave());
    storage.setItem(SAVE_KEY, "{not-json");
    expect(loadSave(storage).coins).toBe(18);
    expect(loadSave(storage).unlockedCourses).toEqual([1]);
  });

  it("persists coins, upgrades, best distance, courses, mute, and age", () => {
    const storage = new MemoryStorage();
    const save = defaultSave();
    save.coins = 240;
    save.slingshot = 3;
    save.income = 2;
    save.hyperBooster = 1;
    save.rocketByCourse[1] = 4;
    save.bestDistance = 188.5;
    save.bestByCourse[1] = 188.5;
    save.unlockedCourses = [1, 2];
    save.currentCourse = 2;
    save.mute = true;
    save.ageGroup = "under13";
    writeSave(storage, save);

    const loaded = loadSave(storage);
    expect(loaded.coins).toBe(240);
    expect(loaded.slingshot).toBe(3);
    expect(loaded.income).toBe(2);
    expect(loaded.hyperBooster).toBe(1);
    expect(loaded.rocketByCourse[1]).toBe(4);
    expect(loaded.bestDistance).toBe(188.5);
    expect(loaded.unlockedCourses).toEqual([1, 2]);
    expect(loaded.currentCourse).toBe(2);
    expect(loaded.mute).toBe(true);
    expect(loaded.ageGroup).toBe("under13");
  });

  it("sanitizes hostile or partial payloads", () => {
    const cleaned = sanitizeSave({
      coins: -12,
      slingshot: 2.9,
      currentCourse: 3,
      unlockedCourses: [2, "nope", 1],
      ageGroup: "adult",
      mute: "yes",
      rocketByCourse: { 1: 3 },
    });
    expect(cleaned.coins).toBe(0);
    expect(cleaned.slingshot).toBe(2);
    expect(cleaned.unlockedCourses).toEqual([1, 2]);
    expect(cleaned.currentCourse).toBe(1);
    expect(cleaned.ageGroup).toBeNull();
    expect(cleaned.mute).toBe(false);
    expect(cleaned.rocketByCourse[1]).toBe(3);
    expect(cleaned.rocketByCourse[2]).toBe(0);
  });
});
