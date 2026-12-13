import {
  Envelope,
  Expense,
  addDays,
  daysInMonth,
  envelopeStatus,
  expensesInMonth,
  isValidIsoDate,
  monthOf,
  monthStatuses,
  moveMoney,
  pace,
  paceAlert,
  totals,
  unassigned,
} from "./envelopes";

const food: Envelope = { id: "food", name: "Food", budgeted: 300000 };
const transport: Envelope = { id: "transport", name: "Transport", budgeted: 80000 };
const phone: Envelope = { id: "phone", name: "Phone", budgeted: 25000 };
const envelopes = [food, transport, phone];

const exp = (id: string, envelopeId: string, amount: number, date: string): Expense => ({
  id,
  envelopeId,
  amount,
  date,
});

const december: Expense[] = [
  exp("1", "food", 45500, "2026-12-02"),
  exp("2", "food", 12000, "2026-12-09"),
  exp("3", "transport", 6500, "2026-12-03"),
  exp("4", "phone", 25000, "2026-12-01"),
];

describe("dates", () => {
  it("knows the length of a month, including leap years", () => {
    expect(daysInMonth(2026, 12)).toBe(31);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
  });

  it("extracts the month and rejects bad dates", () => {
    expect(monthOf("2026-12-13")).toBe("2026-12");
    expect(() => monthOf("2026-13-01")).toThrow();
    expect(() => monthOf("2026-02-30")).toThrow();
    expect(() => monthOf("13/12/2026")).toThrow();
  });

  it("keeps only the expenses of one month", () => {
    const mixed = [...december, exp("5", "food", 9000, "2026-11-30"), exp("6", "food", 9000, "2027-01-01")];
    expect(expensesInMonth(mixed, "2026-12")).toHaveLength(4);
    expect(expensesInMonth(mixed, "2026-11")).toHaveLength(1);
  });
});

describe("envelopeStatus", () => {
  it("worked example: 57,500 spent of 300,000", () => {
    const s = envelopeStatus(food, december);
    expect(s.spent).toBe(57500);
    expect(s.remaining).toBe(242500);
    expect(s.usedPercent).toBe(19); // 19.17 rounded down
    expect(s.level).toBe("ok");
  });

  it("ignores expenses that belong to other envelopes", () => {
    expect(envelopeStatus(transport, december).spent).toBe(6500);
  });

  it("is a warning from 80% up to exactly 100%", () => {
    const e: Envelope = { id: "e", name: "E", budgeted: 100000 };
    expect(envelopeStatus(e, [exp("a", "e", 79999, "2026-12-01")]).level).toBe("ok");
    expect(envelopeStatus(e, [exp("a", "e", 80000, "2026-12-01")]).level).toBe("warning");
    const full = envelopeStatus(e, [exp("a", "e", 100000, "2026-12-01")]);
    expect(full.level).toBe("warning");
    expect(full.remaining).toBe(0);
  });

  it("is over when spending passes the budget, and remaining goes negative", () => {
    const e: Envelope = { id: "e", name: "E", budgeted: 100000 };
    const s = envelopeStatus(e, [exp("a", "e", 120000, "2026-12-01")]);
    expect(s.level).toBe("over");
    expect(s.remaining).toBe(-20000);
    expect(s.usedPercent).toBe(120);
  });

  it("handles a zero budget", () => {
    const e: Envelope = { id: "e", name: "E", budgeted: 0 };
    expect(envelopeStatus(e, [])).toMatchObject({ usedPercent: 0, level: "ok" });
    expect(envelopeStatus(e, [exp("a", "e", 500, "2026-12-01")])).toMatchObject({
      usedPercent: 100,
      level: "over",
    });
  });

  it("treats a refund as negative spending and never shows below 0%", () => {
    const s = envelopeStatus(food, [exp("a", "food", 10000, "2026-12-01"), exp("b", "food", -15000, "2026-12-02")]);
    expect(s.spent).toBe(-5000);
    expect(s.remaining).toBe(305000);
    expect(s.usedPercent).toBe(0);
  });
});

describe("monthStatuses and totals", () => {
  it("ignores other months and sums everything", () => {
    const mixed = [...december, exp("5", "food", 99000, "2026-11-15")];
    const statuses = monthStatuses(envelopes, mixed, "2026-12");
    expect(statuses.map((s) => s.spent)).toEqual([57500, 6500, 25000]);
    expect(statuses[2].level).toBe("warning"); // phone is fully used
    expect(totals(statuses)).toEqual({ budgeted: 405000, spent: 89000, remaining: 316000 });
  });
});

describe("pace", () => {
  const at = (usedPercent: number) => ({ ...envelopeStatus(food, []), usedPercent });

  it("worked example: day 10 of December is 32% of the month", () => {
    const p = pace(at(60), "2026-12-10");
    expect(p.elapsedPercent).toBe(32);
    expect(p.aheadBy).toBe(28);
    expect(p.ahead).toBe(true);
  });

  it("is not ahead when within the tolerance", () => {
    expect(pace(at(40), "2026-12-10").ahead).toBe(false); // 8 points ahead
    expect(pace(at(47), "2026-12-10").ahead).toBe(false); // exactly 15 points
    expect(pace(at(48), "2026-12-10").ahead).toBe(true); // 16 points
  });

  it("accepts a custom tolerance and never flags an untouched envelope", () => {
    expect(pace(at(40), "2026-12-10", 5).ahead).toBe(true);
    expect(pace(at(0), "2026-12-10").ahead).toBe(false);
  });

  it("uses the real length of the month", () => {
    expect(pace(at(50), "2026-02-14").elapsedPercent).toBe(50); // 14 of 28
  });
});

describe("moveMoney", () => {
  it("moves budget and leaves the original array untouched", () => {
    const moved = moveMoney(envelopes, december, "food", "transport", 100000);
    expect(moved.find((e) => e.id === "food")?.budgeted).toBe(200000);
    expect(moved.find((e) => e.id === "transport")?.budgeted).toBe(180000);
    expect(moved.find((e) => e.id === "phone")?.budgeted).toBe(25000);
    expect(food.budgeted).toBe(300000);
    expect(envelopes[1].budgeted).toBe(80000);
  });

  it("allows moving exactly what is left, but no more", () => {
    // food has 300,000 - 57,500 = 242,500 left
    expect(moveMoney(envelopes, december, "food", "transport", 242500)[0].budgeted).toBe(57500);
    expect(() => moveMoney(envelopes, december, "food", "transport", 242501)).toThrow(RangeError);
  });

  it("rejects bad input", () => {
    expect(() => moveMoney(envelopes, december, "food", "transport", 0)).toThrow(RangeError);
    expect(() => moveMoney(envelopes, december, "food", "transport", -5)).toThrow(RangeError);
    expect(() => moveMoney(envelopes, december, "food", "transport", 1.5)).toThrow(RangeError);
    expect(() => moveMoney(envelopes, december, "food", "food", 100)).toThrow();
    expect(() => moveMoney(envelopes, december, "nope", "food", 100)).toThrow();
    expect(() => moveMoney(envelopes, december, "food", "nope", 100)).toThrow();
  });
});

describe("unassigned", () => {
  it("shows income not yet assigned to an envelope", () => {
    expect(unassigned(500000, envelopes)).toBe(95000);
    expect(unassigned(405000, envelopes)).toBe(0);
    expect(unassigned(400000, envelopes)).toBe(-5000);
  });
});

describe("paceAlert", () => {
  const groceries: Envelope = { id: "g", name: "Groceries", budgeted: 300000 };
  const statusFor = (envelope: Envelope, amount: number) =>
    envelopeStatus(envelope, amount === 0 ? [] : [exp("x", envelope.id, amount, "2026-12-05")]);

  it("worked example: 215,000 of 300,000 on day 13 is 71% used vs 41% of the month", () => {
    expect(paceAlert(statusFor(groceries, 215000), "2026-12-13")).toBe(true);
  });

  it("does not alert when spending is in line with the calendar", () => {
    expect(paceAlert(statusFor(groceries, 90000), "2026-12-13")).toBe(false); // 30% vs 41%
  });

  it("does not alert on an untouched envelope", () => {
    expect(paceAlert(statusFor(groceries, 0), "2026-12-13")).toBe(false);
  });

  it("does not alert once the envelope is used up or over (a paid fixed bill)", () => {
    expect(paceAlert(statusFor(groceries, 300000), "2026-12-13")).toBe(false);
    expect(paceAlert(statusFor(groceries, 320000), "2026-12-13")).toBe(false);
  });
});

describe("addDays and isValidIsoDate", () => {
  it("moves across month, year and leap-day boundaries", () => {
    expect(addDays("2026-12-13", -1)).toBe("2026-12-12");
    expect(addDays("2026-12-01", -1)).toBe("2026-11-30");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-13", 0)).toBe("2026-12-13");
  });

  it("validates dates without throwing", () => {
    expect(isValidIsoDate("2026-12-13")).toBe(true);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("13/12/2026")).toBe(false);
    expect(isValidIsoDate("")).toBe(false);
  });
});
