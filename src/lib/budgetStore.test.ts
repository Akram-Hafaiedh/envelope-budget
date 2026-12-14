import { Envelope, Expense } from "../core/envelopes";
import { BudgetApi } from "./budgetApi";
import { addExpense, connect, disconnect, getState, refresh, resetStore, subscribe } from "./budgetStore";
import { SAMPLE_INCOME, sampleEnvelopes, sampleExpenses } from "./sampleData";

const NOW = new Date(2026, 11, 13, 10, 0); // 13 December 2026, local time

/** An in-memory stand-in for the database, so the store can be tested without Supabase. */
function fakeApi(overrides: Partial<BudgetApi> = {}) {
  const db = { envelopes: [] as Envelope[], expenses: [] as Expense[], income: 0 };
  const calls: string[] = [];
  let n = 0;
  const api: BudgetApi = {
    async load(userId, month) {
      calls.push(`load:${userId}:${month}`);
      return {
        envelopes: [...db.envelopes],
        expenses: db.expenses.filter((e) => e.date.startsWith(month)),
        income: db.income,
      };
    },
    async seed(userId, _month, envelopes, income) {
      calls.push(`seed:${userId}`);
      db.envelopes = [...envelopes];
      db.income = income;
    },
    async insertExpense(userId, expense) {
      calls.push(`insert:${userId}`);
      const saved: Expense = { ...expense, id: `db-${++n}` };
      db.expenses.push(saved);
      return saved;
    },
    ...overrides,
  };
  return { api, db, calls };
}

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => resetStore());

describe("sample mode", () => {
  it("starts with the sample data", () => {
    const s = getState();
    expect(s).toMatchObject({ source: "sample", loading: false, error: null, income: SAMPLE_INCOME });
    expect(s.envelopes).toBe(sampleEnvelopes);
    expect(s.expenses).toHaveLength(sampleExpenses.length);
  });

  it("adds an expense locally with a unique id and a new state object", async () => {
    const before = getState();
    const a = await addExpense({ envelopeId: "fun", amount: 5000, date: "2026-12-13", note: "cinema" });
    const b = await addExpense({ envelopeId: "fun", amount: 1000, date: "2026-12-13" });
    expect(a.ok && b.ok).toBe(true);
    expect(a.ok && b.ok && a.expense.id !== b.expense.id).toBe(true);
    expect(getState()).not.toBe(before);
    expect(before.expenses).toHaveLength(sampleExpenses.length); // old state untouched
    expect(getState().expenses).toHaveLength(sampleExpenses.length + 2);
  });

  it("tells subscribers, and stops after unsubscribe", async () => {
    const listener = jest.fn();
    const off = subscribe(listener);
    await addExpense({ envelopeId: "fun", amount: 1000, date: "2026-12-13" });
    expect(listener).toHaveBeenCalledTimes(1);
    off();
    await addExpense({ envelopeId: "fun", amount: 1000, date: "2026-12-13" });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("disconnect while already in sample mode changes nothing", () => {
    const before = getState();
    disconnect();
    expect(getState()).toBe(before);
  });
});

describe("connect", () => {
  it("a new account gets the starter envelopes, once, and no expenses", async () => {
    const { api, calls } = fakeApi();
    await connect(api, "u1", NOW);
    const s = getState();
    expect(s).toMatchObject({ source: "synced", loading: false, error: null, today: "2026-12-13", month: "2026-12" });
    expect(s.envelopes).toEqual(sampleEnvelopes);
    expect(s.income).toBe(SAMPLE_INCOME);
    expect(s.expenses).toEqual([]);
    expect(calls.filter((c) => c.startsWith("seed"))).toHaveLength(1);
  });

  it("an existing account is loaded as it is, with no seeding", async () => {
    const { api, db, calls } = fakeApi();
    db.envelopes = [{ id: "mine", name: "Mine", budgeted: 1000 }];
    db.income = 5000;
    db.expenses = [
      { id: "x1", envelopeId: "mine", amount: 200, date: "2026-12-02" },
      { id: "x0", envelopeId: "mine", amount: 999, date: "2026-11-30" },
    ];
    await connect(api, "u1", NOW);
    expect(getState().envelopes).toEqual(db.envelopes);
    expect(getState().expenses.map((e) => e.id)).toEqual(["x1"]); // only this month
    expect(getState().income).toBe(5000);
    expect(calls.some((c) => c.startsWith("seed"))).toBe(false);
  });

  it("shows loading while it waits", async () => {
    const gate = deferred<void>();
    const { api } = fakeApi({
      async load() {
        await gate.promise;
        return { envelopes: [{ id: "a", name: "A", budgeted: 1 }], expenses: [], income: 0 };
      },
    });
    const pending = connect(api, "u1", NOW);
    expect(getState()).toMatchObject({ source: "synced", loading: true, envelopes: [] });
    gate.resolve();
    await pending;
    expect(getState().loading).toBe(false);
  });

  it("a token refresh for the same person does not reload", async () => {
    const { api, calls } = fakeApi();
    await connect(api, "u1", NOW);
    const loads = calls.filter((c) => c.startsWith("load")).length;
    await connect(api, "u1", NOW);
    expect(calls.filter((c) => c.startsWith("load")).length).toBe(loads);
  });

  it("a failed load shows the error, and refresh recovers", async () => {
    let fail = true;
    const { api, db } = fakeApi();
    db.envelopes = [{ id: "a", name: "A", budgeted: 1 }];
    const real = api.load;
    api.load = async (u, m) => {
      if (fail) throw new Error("network down");
      return real(u, m);
    };
    await connect(api, "u1", NOW);
    expect(getState()).toMatchObject({ source: "synced", loading: false, error: "network down" });
    fail = false;
    await refresh(NOW);
    expect(getState()).toMatchObject({ error: null, loading: false });
    expect(getState().envelopes).toHaveLength(1);
  });

  it("connect after an error retries even for the same person", async () => {
    let fail = true;
    const { api } = fakeApi();
    const real = api.load;
    api.load = async (u, m) => {
      if (fail) throw new Error("boom");
      return real(u, m);
    };
    await connect(api, "u1", NOW);
    fail = false;
    await connect(api, "u1", NOW);
    expect(getState().error).toBeNull();
  });

  it("a slow answer for the previous person cannot overwrite the new person", async () => {
    const slow = deferred<{ envelopes: Envelope[]; expenses: Expense[]; income: number }>();
    const { api } = fakeApi({
      async load(userId) {
        if (userId === "alice") return slow.promise;
        return { envelopes: [{ id: "b", name: "Bob's", budgeted: 1 }], expenses: [], income: 7 };
      },
    });
    const first = connect(api, "alice", NOW);
    await connect(api, "bob", NOW);
    slow.resolve({ envelopes: [{ id: "a", name: "Alice's", budgeted: 9 }], expenses: [], income: 9 });
    await first;
    expect(getState().envelopes.map((e) => e.name)).toEqual(["Bob's"]);
    expect(getState().income).toBe(7);
  });
});

describe("refresh", () => {
  it("does nothing when signed out", async () => {
    const before = getState();
    await refresh(NOW);
    expect(getState()).toBe(before);
  });

  it("moves to the new month when the date has changed", async () => {
    const { api, calls } = fakeApi();
    await connect(api, "u1", new Date(2026, 11, 31, 23, 0));
    await refresh(new Date(2027, 0, 1, 8, 0));
    expect(getState()).toMatchObject({ today: "2027-01-01", month: "2027-01" });
    expect(calls.at(-1)).toBe("load:u1:2027-01");
  });
});

describe("addExpense when signed in", () => {
  it("saves in the database first and shows the saved row", async () => {
    const { api, calls } = fakeApi();
    await connect(api, "u1", NOW);
    const r = await addExpense({ envelopeId: "fun", amount: 5000, date: "2026-12-13", note: "cinema" });
    expect(r.ok && r.expense).toMatchObject({ id: "db-1", envelopeId: "fun", amount: 5000, note: "cinema" });
    expect(calls).toContain("insert:u1");
    expect(getState().expenses.map((e) => e.id)).toEqual(["db-1"]);
  });

  it("reports a failure and shows nothing that was not saved", async () => {
    const { api } = fakeApi({
      async insertExpense() {
        throw new Error("row-level security policy violated");
      },
    });
    await connect(api, "u1", NOW);
    const before = getState();
    const r = await addExpense({ envelopeId: "fun", amount: 5000, date: "2026-12-13" });
    expect(r).toEqual({ ok: false, error: "row-level security policy violated" });
    expect(getState().expenses).toBe(before.expenses);
  });

  it("does not add the same saved row twice", async () => {
    const saved: Expense = { id: "same", envelopeId: "fun", amount: 1, date: "2026-12-13" };
    const { api } = fakeApi({
      async insertExpense() {
        return saved;
      },
    });
    await connect(api, "u1", NOW);
    await addExpense({ envelopeId: "fun", amount: 1, date: "2026-12-13" });
    await addExpense({ envelopeId: "fun", amount: 1, date: "2026-12-13" });
    expect(getState().expenses.filter((e) => e.id === "same")).toHaveLength(1);
  });

  it("a save that finishes after sign-out does not leak into the sample", async () => {
    const gate = deferred<Expense>();
    const { api } = fakeApi({ insertExpense: () => gate.promise });
    await connect(api, "u1", NOW);
    const pending = addExpense({ envelopeId: "fun", amount: 1, date: "2026-12-13" });
    disconnect();
    gate.resolve({ id: "late", envelopeId: "fun", amount: 1, date: "2026-12-13" });
    expect((await pending).ok).toBe(true); // it was saved for that person
    expect(getState().source).toBe("sample");
    expect(getState().expenses.map((e) => e.id)).not.toContain("late");
  });
});

describe("disconnect", () => {
  it("goes back to the sample and forgets the person's data", async () => {
    const { api } = fakeApi();
    await connect(api, "u1", NOW);
    await addExpense({ envelopeId: "fun", amount: 5000, date: "2026-12-13", note: "private" });
    disconnect();
    expect(getState().source).toBe("sample");
    expect(getState().expenses).toBe(sampleExpenses);
    expect(JSON.stringify(getState())).not.toContain("private");
  });

  it("a saved person can connect again after signing out", async () => {
    const { api, calls } = fakeApi();
    await connect(api, "u1", NOW);
    disconnect();
    await connect(api, "u1", NOW);
    expect(calls.filter((c) => c.startsWith("load")).length).toBeGreaterThanOrEqual(2);
    expect(getState().source).toBe("synced");
  });
});
