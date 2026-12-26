import { describe, expect, it } from "vitest";
import {
  PART_LABELS,
  PART_ORDER,
  attachedPartIds,
  describeRocketUpgrade,
  evolutionFromRocketLevel,
} from "./evolution";

describe("4-part rocket evolution", () => {
  it("starts each course as a bare tin capsule", () => {
    const evo = evolutionFromRocketLevel(0);
    expect(evo.attachedCount).toBe(0);
    expect(evo.leftFin).toBe(false);
    expect(evo.rightFin).toBe(false);
    expect(evo.noseCone).toBe(false);
    expect(evo.engine).toBe(false);
    expect(evo.nextPart).toBe("leftFin");
    expect(attachedPartIds(0)).toEqual([]);
  });

  it("attaches the four visible parts in the required order", () => {
    expect(PART_ORDER).toEqual(["leftFin", "rightFin", "noseCone", "engine"]);
    expect(evolutionFromRocketLevel(1).leftFin).toBe(true);
    expect(evolutionFromRocketLevel(1).rightFin).toBe(false);
    expect(evolutionFromRocketLevel(2).rightFin).toBe(true);
    expect(evolutionFromRocketLevel(2).noseCone).toBe(false);
    expect(evolutionFromRocketLevel(3).noseCone).toBe(true);
    expect(evolutionFromRocketLevel(3).engine).toBe(false);
    expect(evolutionFromRocketLevel(4).engine).toBe(true);
    expect(attachedPartIds(4)).toEqual(["leftFin", "rightFin", "noseCone", "engine"]);
  });

  it("names the next part and then switches to tune levels", () => {
    expect(describeRocketUpgrade(0)).toBe(`Next: ${PART_LABELS.leftFin}`);
    expect(describeRocketUpgrade(3)).toBe(`Next: ${PART_LABELS.engine}`);
    expect(describeRocketUpgrade(4)).toBe("Fully assembled");
    expect(evolutionFromRocketLevel(6).tuneLevel).toBe(2);
    expect(describeRocketUpgrade(6)).toBe("Tune Lv 2");
  });
});
