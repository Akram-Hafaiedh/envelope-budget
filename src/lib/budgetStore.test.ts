import { Envelope, Expense } from "../core/envelopes";
import { MonthBudget } from "../core/monthBudgets";
import { BudgetApi, HAS_EXPENSES_MESSAGE } from "./budgetApi";
import {
  addEnvelope,
  addExpense,
  archiveEnvelope,
  restoreEnvelope,
  updateExpense,
  removeExpense,
  connect,
  QUIET_RELOAD_DELAY_MS,
  refreshQuietly,
  disconnect,
  getState,
  refresh,
  removeEnvelope,
  resetStore,
  setIncome,
  subscribe,
  updateEnvelope,
  viewMonth,
} from "./budgetStore";
import { SAMPLE_INCOME, sampleEnvelopes, sampleExpenses } from "./sampleData";

const NOW = new Date(2026, 11, 13, 10, 0); // 13 December 2026, local time

/** An in-memory stand-in for the database, so the store can be tested without Supabase. */
function fakeApi(overrides: Partial<BudgetApi> = {}) {
  const db = {
    envelopes: [] as Envelope[],
    archived: [] as Envelope[],
    expenses: [] as Expense[],
    income: 0,
    budgets: [] as MonthBudget[],
  };
  const calls: string[] = [];
  const live = { subscribers: [] as { userId: string; onChange: () => void; stopped: boolean }[] };
  let n = 0;
  const api: BudgetApi = {
    async load(userId, month) {
      calls.push(`load:${userId}:${month}`);
      return {
        envelopes: [...db.envelopes],
        archived: [...db.archived],
        expenses: db.expenses.filter((e) => e.date.startsWith(month)),
        // Like the real API: earlier months, only for envelopes that carry over.
        history: db.expenses.filter(
          (e) => e.date < `${month}-01` && [...db.envelopes, ...db.archived].some((x) => x.id === e.envelopeId && x.carryOver),
        ),
        income: db.income,
        budgets: db.budgets.filter((b) => b.month <= month),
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
    async updateExpense(userId, id, values) {
      calls.push(`updateExpense:${userId}:${id}`);
      const saved: Expense = { ...values, id };
      db.expenses = db.expenses.map((e) => (e.id === id ? saved : e));
      return saved;
    },
    async deleteExpense(userId, id) {
      calls.push(`deleteExpense:${userId}:${id}`);
      db.expenses = db.expenses.filter((e) => e.id !== id);
    },
    async archiveEnvelope(userId, id) {
      calls.push(`archiveEnvelope:${userId}:${id}`);
      const e = db.envelopes.find((x) => x.id === id);
      if (e) db.archived.push(e);
      db.envelopes = db.envelopes.filter((x) => x.id !== id);
    },
    async restoreEnvelope(userId, id) {
      calls.push(`restoreEnvelope:${userId}:${id}`);
      const e = db.archived.find((x) => x.id === id);
      if (e) db.envelopes.push(e);
      db.archived = db.archived.filter((x) => x.id !== id);
    },
    async insertEnvelope(userId, envelope) {
      calls.push(`insertEnvelope:${userId}:${envelope.id}`);
      db.envelopes.push(envelope);
      return envelope;
    },
    async updateEnvelope(userId, id, values, month) {
      calls.push(`updateEnvelope:${userId}:${id}:${month}`);
      const { carryOver, carryFrom, budgeted, oneMonth, ...plain } = values;
      db.envelopes = db.envelopes.map((e) => {
        if (e.id !== id) return e;
        const { carryOver: _o, carryFrom: _f, carriedIn: _c, ...rest } = e;
        return carryOver ? { ...rest, ...plain, carryOver: true, carryFrom } : carryOver === false ? { ...rest, ...plain } : { ...e, ...plain };
      });
      // Step 5.2: like the real API, the budget is a row for that month, not a field on the envelope.
      db.budgets = db.budgets.filter((b) => !(b.envelopeId === id && b.month === month));
      db.budgets.push({ envelopeId: id, month, budgeted, oneMonth: !!oneMonth });
      const e = db.envelopes.find((x) => x.id === id) as Envelope;
      return { ...e, budgeted };
    },
    async deleteEnvelope(userId, id) {
      calls.push(`deleteEnvelope:${userId}:${id}`);
      if (db.expenses.some((e) => e.envelopeId === id)) throw new Error(HAS_EXPENSES_MESSAGE);
      db.envelopes = db.envelopes.filter((e) => e.id !== id);
    },
    async setIncome(userId, month, income, oneMonth) {
      calls.push(`setIncome:${userId}:${month}:${!!oneMonth}`);
      db.income = income;
    },
    subscribe(userId, onChange) {
      calls.push(`subscribe:${userId}`);
      const sub = { userId, onChange, stopped: false };
      live.subscribers.push(sub);
      return () => {
        sub.stopped = true;
      };
    },
    ...overrides,
  };
  /** The database tells every active subscriber that something changed. */
  const emit = () => live.subscribers.filter((s) => !s.stopped).forEach((s) => s.onChange());
  return { api, db, calls, live, emit };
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
        return { envelopes: [{ id: "a", name: "A", budgeted: 1 }], archived: [], expenses: [], income: 0 };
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
    const slow = deferred<{ envelopes: Envelope[]; archived: Envelope[]; expenses: Expense[]; income: number }>();
    const { api } = fakeApi({
      async load(userId) {
        if (userId === "alice") return slow.promise;
        return { envelopes: [{ id: "b", name: "Bob's", budgeted: 1 }], archived: [], expenses: [], income: 7 };
      },
    });
    const first = connect(api, "alice", NOW);
    await connect(api, "bob", NOW);
    slow.resolve({ envelopes: [{ id: "a", name: "Alice's", budgeted: 9 }], archived: [], expenses: [], income: 9 });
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

describe("editing envelopes and income: sample mode", () => {
  it("adds, renames, re-budgets and deletes in memory", async () => {
    expect(await addEnvelope({ name: "Gifts", budgeted: 20000 })).toEqual({ ok: true });
    expect(getState().envelopes.at(-1)).toEqual({ id: "gifts", name: "Gifts", budgeted: 20000 });

    expect(await updateEnvelope("gifts", { name: "Presents", budgeted: 30000 })).toEqual({ ok: true });
    expect(getState().envelopes.at(-1)).toEqual({ id: "gifts", name: "Presents", budgeted: 30000 });

    expect(await removeEnvelope("gifts")).toEqual({ ok: true });
    expect(getState().envelopes.some((e) => e.id === "gifts")).toBe(false);
  });

  it("changes the income", async () => {
    expect(await setIncome(2000000)).toEqual({ ok: true });
    expect(getState().income).toBe(2000000);
  });

  it("refuses to delete an envelope that has expenses", async () => {
    const withExpense = sampleExpenses[0].envelopeId;
    expect(await removeEnvelope(withExpense)).toEqual({ ok: false, error: HAS_EXPENSES_MESSAGE });
    expect(getState().envelopes.some((e) => e.id === withExpense)).toBe(true);
  });

  it("does not touch the sample data array itself", async () => {
    await addEnvelope({ name: "Gifts", budgeted: 1000 });
    expect(sampleEnvelopes.some((e) => e.id === "gifts")).toBe(false);
  });

  it("reports an unknown envelope on update", async () => {
    expect(await updateEnvelope("nope", { name: "X", budgeted: 1 })).toMatchObject({ ok: false });
  });
});

describe("editing envelopes and income: synced mode", () => {
  async function signedIn(overrides: Partial<BudgetApi> = {}) {
    const f = fakeApi(overrides);
    f.db.envelopes = [
      { id: "rent", name: "Rent", budgeted: 450000 },
      { id: "fun", name: "Fun", budgeted: 100000 },
    ];
    f.db.income = 1800000;
    await connect(f.api, "u1", NOW);
    return f;
  }

  it("saves a new envelope in the database, then shows it", async () => {
    const { calls, db } = await signedIn();
    expect(await addEnvelope({ name: "Phone bill", budgeted: 25000 })).toEqual({ ok: true });
    expect(calls).toContain("insertEnvelope:u1:phone-bill");
    expect(db.envelopes.map((e) => e.id)).toContain("phone-bill");
    expect(getState().envelopes.map((e) => e.id)).toEqual(["rent", "fun", "phone-bill"]);
  });

  it("does not show an envelope the database refused", async () => {
    await signedIn({
      insertEnvelope: async () => {
        throw new Error("duplicate key");
      },
    });
    expect(await addEnvelope({ name: "Phone", budgeted: 1 })).toEqual({ ok: false, error: "duplicate key" });
    expect(getState().envelopes.map((e) => e.id)).toEqual(["rent", "fun"]);
  });

  it("updates an envelope", async () => {
    const { calls } = await signedIn();
    expect(await updateEnvelope("fun", { name: "Fun money", budgeted: 120000 })).toEqual({ ok: true });
    expect(calls).toContain("updateEnvelope:u1:fun:2026-12");
    expect(getState().envelopes[1]).toEqual({ id: "fun", name: "Fun money", budgeted: 120000 });
  });

  it("keeps the old values when the update is refused", async () => {
    await signedIn({
      updateEnvelope: async () => {
        throw new Error("offline");
      },
    });
    expect(await updateEnvelope("fun", { name: "X", budgeted: 1 })).toEqual({ ok: false, error: "offline" });
    expect(getState().envelopes[1]).toEqual({ id: "fun", name: "Fun", budgeted: 100000 });
  });

  it("deletes an envelope with no expenses", async () => {
    const { calls } = await signedIn();
    expect(await removeEnvelope("fun")).toEqual({ ok: true });
    expect(calls).toContain("deleteEnvelope:u1:fun");
    expect(getState().envelopes.map((e) => e.id)).toEqual(["rent"]);
  });

  it("keeps an envelope whose old expenses only the database knows about", async () => {
    // The store only holds this month's expenses; an older one still blocks the delete in the database.
    await signedIn({
      deleteEnvelope: async () => {
        throw new Error(HAS_EXPENSES_MESSAGE);
      },
    });
    expect(await removeEnvelope("fun")).toEqual({ ok: false, error: HAS_EXPENSES_MESSAGE });
    expect(getState().envelopes.map((e) => e.id)).toEqual(["rent", "fun"]);
  });

  it("sets the income of the current month", async () => {
    const { calls, db } = await signedIn();
    expect(await setIncome(2000000)).toEqual({ ok: true });
    expect(calls).toContain("setIncome:u1:2026-12:false");
    expect(db.income).toBe(2000000);
    expect(getState().income).toBe(2000000);
  });

  it("passes the \"this month only\" flag to the database", async () => {
    const { calls } = await signedIn();
    await setIncome(2000000, { incomeThisMonthOnly: true });
    expect(calls).toContain("setIncome:u1:2026-12:true");
  });

  it("ignores a save that finishes after sign-out", async () => {
    const gate = deferred<void>();
    await signedIn({ setIncome: () => gate.promise });
    const pending = setIncome(5);
    disconnect();
    gate.resolve();
    await pending;
    expect(getState().source).toBe("sample");
    expect(getState().income).toBe(SAMPLE_INCOME);
  });

  it("edits locally again after sign-out", async () => {
    await signedIn();
    disconnect();
    // After sign-out the store is in sample mode again, so edits are local and succeed.
    expect(await setIncome(1)).toEqual({ ok: true });
  });
});

describe("starter envelopes", () => {
  it("are not created again for someone who deleted all their envelopes", async () => {
    const f = fakeApi();
    f.db.envelopes = [];
    f.db.income = 1800000;
    await connect(f.api, "u9", NOW);
    expect(f.calls.some((c) => c.startsWith("seed:"))).toBe(false);
    expect(getState().envelopes).toEqual([]);
    expect(getState().income).toBe(1800000);
  });
});

describe("live updates", () => {
  const loads = (calls: string[]) => calls.filter((c) => c.startsWith("load:")).length;
  const later = () => jest.advanceTimersByTimeAsync(QUIET_RELOAD_DELAY_MS + 1);

  async function signedIn(overrides: Partial<BudgetApi> = {}) {
    const f = fakeApi(overrides);
    f.db.envelopes = [{ id: "rent", name: "Rent", budgeted: 450000 }];
    f.db.income = 1800000;
    await connect(f.api, "u1", NOW);
    return f;
  }

  beforeEach(() => jest.useFakeTimers({ now: NOW }));
  afterEach(() => jest.useRealTimers());

  it("listens once the budget is loaded, and not in sample mode", async () => {
    expect(getState().source).toBe("sample");
    const f = await signedIn();
    expect(f.calls.filter((c) => c.startsWith("subscribe:"))).toEqual(["subscribe:u1"]);
  });

  it("does not listen twice after a refresh or a second connect for the same person", async () => {
    const f = await signedIn();
    await refresh(NOW);
    await connect(f.api, "u1", NOW);
    expect(f.live.subscribers).toHaveLength(1);
  });

  it("shows a change made on another device without a spinner or an error", async () => {
    const f = await signedIn();
    f.db.expenses.push({ id: "other-device", envelopeId: "rent", amount: 450000, date: "2026-12-12" });
    f.emit();
    expect(getState().expenses).toHaveLength(0); // not yet: waits for a quiet moment
    await later();
    expect(getState().expenses.map((e) => e.id)).toEqual(["other-device"]);
    expect(getState()).toMatchObject({ loading: false, error: null, source: "synced" });
  });

  it("reloads once for a burst of changes", async () => {
    const f = await signedIn();
    const before = loads(f.calls);
    f.emit();
    f.emit();
    f.emit();
    await later();
    expect(loads(f.calls) - before).toBe(1);
  });

  it("leaves the state object alone when nothing really changed (the echo of our own save)", async () => {
    const f = await signedIn();
    await addExpense({ envelopeId: "rent", amount: 1000, date: "2026-12-13" });
    const shown = getState();
    f.emit();
    await later();
    expect(getState()).toBe(shown);
  });

  it("keeps what is shown when the quiet reload fails", async () => {
    const f = await signedIn();
    const shown = getState();
    f.api.load = async () => {
      throw new Error("offline");
    };
    f.emit();
    await later();
    expect(getState()).toBe(shown);
    expect(getState().error).toBeNull();
  });

  it("stops listening and drops a waiting reload on sign-out", async () => {
    const f = await signedIn();
    const before = loads(f.calls);
    f.emit();
    disconnect();
    await later();
    expect(f.live.subscribers[0].stopped).toBe(true);
    expect(loads(f.calls)).toBe(before);
    expect(getState().source).toBe("sample");
  });

  it("switches the subscription when another person signs in", async () => {
    const f = await signedIn();
    await connect(f.api, "u2", NOW);
    expect(f.live.subscribers.map((s) => [s.userId, s.stopped])).toEqual([
      ["u1", true],
      ["u2", false],
    ]);
  });

  it("does not let an older answer overwrite a save made on this device meanwhile", async () => {
    const f = await signedIn();
    const slow = deferred<Awaited<ReturnType<BudgetApi["load"]>>>();
    const realLoad = f.api.load;
    f.api.load = () => slow.promise; // the reload starts and waits
    f.emit();
    await later();
    f.api.load = realLoad;
    const saved = await addExpense({ envelopeId: "rent", amount: 5000, date: "2026-12-13", note: "new" });
    expect(saved.ok).toBe(true);
    slow.resolve({ envelopes: [{ id: "rent", name: "Rent", budgeted: 450000 }], archived: [], expenses: [], income: 1800000 }); // from before the save
    await later();
    await later();
    expect(getState().expenses.map((e) => e.note)).toEqual(["new"]); // the old answer was dropped, a new load found it
  });

  it("waits for a save in progress before applying a reload", async () => {
    const gate = deferred<void>();
    const f = await signedIn({
      insertExpense: async (_u, e) => {
        await gate.promise;
        return { ...e, id: "db-1" };
      },
    });
    const pending = addExpense({ envelopeId: "rent", amount: 1, date: "2026-12-13" });
    f.emit();
    await later();
    expect(getState().expenses).toEqual([]);
    gate.resolve();
    expect((await pending).ok).toBe(true);
    expect(getState().expenses.map((e) => e.id)).toEqual(["db-1"]);
  });

  it("does not show an envelope twice when the reload found it before the save finished", async () => {
    const gate = deferred<void>();
    const f = await signedIn({
      insertEnvelope: async (_u, e) => {
        await gate.promise;
        return e;
      },
    });
    const pending = addEnvelope({ name: "Gifts", budgeted: 1000 });
    f.db.envelopes.push({ id: "gifts", name: "Gifts", budgeted: 1000 });
    f.emit();
    gate.resolve();
    await pending;
    await later();
    await later();
    expect(getState().envelopes.filter((e) => e.id === "gifts")).toHaveLength(1);
  });

  it("refreshQuietly also picks up a new day and month", async () => {
    const f = await signedIn();
    f.db.expenses.push({ id: "jan", envelopeId: "rent", amount: 1, date: "2027-01-02" });
    await refreshQuietly(new Date(2027, 0, 3, 9, 0));
    expect(getState()).toMatchObject({ today: "2027-01-03", month: "2027-01" });
    expect(getState().expenses.map((e) => e.id)).toEqual(["jan"]);
  });

  it("refreshQuietly does nothing in sample mode", async () => {
    const before = getState();
    await refreshQuietly(NOW);
    expect(getState()).toBe(before);
  });
});

describe("step V4: expenses and archive", () => {
  async function signedIn() {
    const f = fakeApi();
    f.db.envelopes = [
      { id: "food", name: "Food", budgeted: 100000 },
      { id: "fun", name: "Fun", budgeted: 50000 },
    ];
    f.db.income = 500000;
    f.db.expenses = [{ id: "x1", envelopeId: "food", amount: 10000, date: "2026-12-05", note: "lunch" }];
    await connect(f.api, "u1", NOW);
    return f;
  }

  it("moves and edits an expense, saved first", async () => {
    const f = await signedIn();
    const r = await updateExpense("x1", { envelopeId: "fun", amount: 12000, date: "2026-12-06" });
    expect(r.ok).toBe(true);
    expect(f.db.expenses[0]).toEqual({ id: "x1", envelopeId: "fun", amount: 12000, date: "2026-12-06" });
    expect(getState().expenses).toEqual([{ id: "x1", envelopeId: "fun", amount: 12000, date: "2026-12-06" }]);
  });

  it("an expense moved to another month leaves this month's list", async () => {
    await signedIn();
    await updateExpense("x1", { envelopeId: "food", amount: 10000, date: "2026-11-30" });
    expect(getState().expenses).toEqual([]);
  });

  it("a failed edit changes nothing", async () => {
    const f = fakeApi({ updateExpense: async () => { throw new Error("offline"); } });
    f.db.envelopes = [{ id: "food", name: "Food", budgeted: 1 }];
    f.db.expenses = [{ id: "x1", envelopeId: "food", amount: 5, date: "2026-12-05" }];
    f.db.income = 1;
    await connect(f.api, "u1", NOW);
    const r = await updateExpense("x1", { envelopeId: "food", amount: 9, date: "2026-12-05" });
    expect(r).toEqual({ ok: false, error: "offline" });
    expect(getState().expenses[0].amount).toBe(5);
  });

  it("refuses an unknown expense or envelope", async () => {
    await signedIn();
    expect((await updateExpense("nope", { envelopeId: "food", amount: 1, date: "2026-12-05" })).ok).toBe(false);
    expect((await updateExpense("x1", { envelopeId: "nope", amount: 1, date: "2026-12-05" })).ok).toBe(false);
  });

  it("deletes an expense", async () => {
    const f = await signedIn();
    expect((await removeExpense("x1")).ok).toBe(true);
    expect(f.db.expenses).toEqual([]);
    expect(getState().expenses).toEqual([]);
  });

  it("archives an envelope, keeps its expenses, and restores it", async () => {
    const f = await signedIn();
    expect((await archiveEnvelope("food")).ok).toBe(true);
    expect(getState().envelopes.map((e) => e.id)).toEqual(["fun"]);
    expect(getState().archived.map((e) => e.id)).toEqual(["food"]);
    expect(getState().expenses).toHaveLength(1);
    expect(f.db.archived).toHaveLength(1);
    expect((await restoreEnvelope("food")).ok).toBe(true);
    expect(getState().envelopes.map((e) => e.id).sort()).toEqual(["food", "fun"]);
    expect(getState().archived).toEqual([]);
  });

  it("will not restore over an active envelope with the same name", async () => {
    await signedIn();
    await archiveEnvelope("food");
    await addEnvelope({ name: "food", budgeted: 1 });
    const r = await restoreEnvelope("food");
    expect(r.ok).toBe(false);
    expect(getState().archived).toHaveLength(1);
  });

  it("a new envelope never reuses the id of an archived one", async () => {
    await signedIn();
    await archiveEnvelope("food");
    await addEnvelope({ name: "Food", budgeted: 1 });
    const ids = [...getState().envelopes, ...getState().archived].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("works locally in sample mode", async () => {
    const first = getState().expenses[0];
    await removeExpense(first.id);
    expect(getState().expenses.some((e) => e.id === first.id)).toBe(false);
    const env = getState().envelopes[0];
    await archiveEnvelope(env.id);
    expect(getState().archived).toEqual([env]);
  });
});

describe("step 5.0: carry-over", () => {
  const signedIn = async () => {
    const { api, db } = fakeApi();
    db.envelopes = [{ id: "fun", name: "Fun", budgeted: 100_000 }];
    await connect(api, "u1", NOW);
    return { api, db };
  };

  it("turning the switch on starts counting this month, so nothing is carried yet", async () => {
    const { db } = await signedIn();
    expect((await updateEnvelope("fun", { name: "Fun", budgeted: 100_000, carryOver: true })).ok).toBe(true);
    expect(db.envelopes[0]).toMatchObject({ carryOver: true, carryFrom: "2026-12" });
    expect(getState().envelopes[0]).toMatchObject({ carryOver: true, carryFrom: "2026-12", carriedIn: 0 });
  });

  it("keeps the original start month when the envelope is edited with the switch still on", async () => {
    const { db } = await signedIn();
    db.envelopes = [{ id: "fun", name: "Fun", budgeted: 100_000, carryOver: true, carryFrom: "2026-10" }];
    await refresh(NOW);
    expect(getState().envelopes[0]?.carriedIn).toBe(200_000); // Oct and Nov, nothing spent
    await updateEnvelope("fun", { name: "Fun", budgeted: 100_000, carryOver: true });
    expect(db.envelopes[0]?.carryFrom).toBe("2026-10");
  });

  it("uses earlier spending from the loaded history", async () => {
    const { db } = await signedIn();
    db.envelopes = [{ id: "fun", name: "Fun", budgeted: 100_000, carryOver: true, carryFrom: "2026-10" }];
    db.expenses = [{ id: "x", envelopeId: "fun", amount: 30_000, date: "2026-10-04" }];
    await refresh(NOW);
    // Oct: 100 - 30 = 70 carried. Nov: nothing spent, 100 + 70 = 170 carried into December.
    expect(getState().envelopes[0]?.carriedIn).toBe(170_000);
  });

  it("turning the switch off clears the carry-over", async () => {
    const { db } = await signedIn();
    db.envelopes = [{ id: "fun", name: "Fun", budgeted: 100_000, carryOver: true, carryFrom: "2026-11" }];
    await refresh(NOW);
    await updateEnvelope("fun", { name: "Fun", budgeted: 100_000, carryOver: false });
    expect(db.envelopes[0]?.carryOver).toBeUndefined();
    expect(getState().envelopes[0]).not.toHaveProperty("carriedIn");
  });

  it("a new envelope can start with the switch on; sample mode works too", async () => {
    resetStore();
    await addEnvelope({ name: "Gifts", budgeted: 20_000, carryOver: true });
    expect(getState().envelopes.find((e) => e.id === "gifts")).toMatchObject({ carryOver: true, carryFrom: "2026-12", carriedIn: 0 });
  });
});

describe("step 5.1: month switcher", () => {
  const withHistory = async () => {
    const { api, db } = fakeApi();
    db.envelopes = [{ id: "fun", name: "Fun", budgeted: 100_000, carryOver: true, carryFrom: "2026-10" }];
    db.expenses = [
      { id: "n1", envelopeId: "fun", amount: 30_000, date: "2026-11-05" },
      { id: "d1", envelopeId: "fun", amount: 60_000, date: "2026-12-02" },
    ];
    await connect(api, "u1", NOW);
    return { api, db };
  };

  it("starts on the current month, which follows the device date", async () => {
    await withHistory();
    expect(getState()).toMatchObject({ month: "2026-12", realMonth: "2026-12" });
  });

  it("shows a past month: its expenses, its last day as today, and the carry-over up to it", async () => {
    await withHistory();
    await viewMonth("2026-11", NOW);
    const s = getState();
    expect(s).toMatchObject({ month: "2026-11", today: "2026-11-30", realMonth: "2026-12", loading: false });
    expect(s.expenses.map((e) => e.id)).toEqual(["n1"]);
    expect(s.envelopes[0]?.carriedIn).toBe(100_000); // October: nothing spent, 100 carried into November
  });

  it("can look any month ahead, not just the next one", async () => {
    await withHistory();
    await viewMonth("2027-01", NOW);
    expect(getState()).toMatchObject({ month: "2027-01", today: "2027-01-01" });
    await viewMonth("2028-06", NOW);
    expect(getState()).toMatchObject({ month: "2028-06", today: "2028-06-01" });
  });

  it("keeps the month you chose when the budget reloads, and follows the device again on the current month", async () => {
    await withHistory();
    await viewMonth("2026-11", NOW);
    await refresh(NOW);
    expect(getState().month).toBe("2026-11");
    await refreshQuietly(NOW);
    expect(getState().month).toBe("2026-11");
    await viewMonth("2026-12", NOW);
    await refresh(new Date(2027, 0, 3));
    expect(getState()).toMatchObject({ month: "2027-01", realMonth: "2027-01", today: "2027-01-03" });
  });

  it("does nothing in sample mode", async () => {
    resetStore();
    await viewMonth("2026-11", NOW);
    expect(getState().month).toBe("2026-12");
  });
});

describe("step 5.2: per-month budgets", () => {
  const signedIn = async () => {
    const { api, db } = fakeApi();
    db.envelopes = [{ id: "fun", name: "Fun", budgeted: 100_000 }];
    await connect(api, "u1", NOW);
    return { api, db };
  };

  it("editing the budget saves it for the viewed month only", async () => {
    const { db } = await signedIn();
    expect((await updateEnvelope("fun", { name: "Fun", budgeted: 150_000 })).ok).toBe(true);
    expect(db.budgets).toEqual([{ envelopeId: "fun", month: "2026-12", budgeted: 150_000, oneMonth: false }]);
    expect(db.envelopes[0]?.budgeted).toBe(100_000); // the base budget stays
    expect(getState().envelopes[0]?.budgeted).toBe(150_000); // this month shows the new one
  });

  it("other months keep their own budget: earlier falls back, later inherits", async () => {
    const { db } = await signedIn();
    await updateEnvelope("fun", { name: "Fun", budgeted: 150_000 }); // December
    await viewMonth("2026-11", NOW);
    expect(getState().envelopes[0]?.budgeted).toBe(100_000); // before the first row: the base budget
    await viewMonth("2027-01", NOW);
    expect(getState().envelopes[0]?.budgeted).toBe(150_000); // latest earlier row carries forward
    db.budgets.push({ envelopeId: "fun", month: "2027-01", budgeted: 80_000 });
    await refresh(NOW);
    expect(getState().envelopes[0]?.budgeted).toBe(80_000);
  });

  it("editing an old month does not change the months after it that have their own row", async () => {
    const { db } = await signedIn();
    db.budgets = [
      { envelopeId: "fun", month: "2026-12", budgeted: 150_000 },
      { envelopeId: "fun", month: "2027-02", budgeted: 90_000 },
    ];
    await viewMonth("2026-11", NOW);
    await updateEnvelope("fun", { name: "Fun", budgeted: 120_000 }); // November
    await viewMonth("2027-02", NOW);
    expect(getState().envelopes[0]?.budgeted).toBe(90_000); // February's own row wins
    await viewMonth("2027-01", NOW);
    expect(getState().envelopes[0]?.budgeted).toBe(150_000); // January still falls back to December
  });

  it("\"this month only\" applies to its month and the next month falls back", async () => {
    const { db } = await signedIn();
    await updateEnvelope("fun", { name: "Fun", budgeted: 150_000 }, { budgetThisMonthOnly: true });
    expect(db.budgets).toEqual([{ envelopeId: "fun", month: "2026-12", budgeted: 150_000, oneMonth: true }]);
    expect(getState().envelopes[0]?.budgeted).toBe(150_000);
    await viewMonth("2027-01", NOW);
    expect(getState().envelopes[0]?.budgeted).toBe(100_000); // the one-month row does not propagate
  });
});
