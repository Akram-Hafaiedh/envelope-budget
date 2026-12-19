import { HAS_EXPENSES_MESSAGE, supabaseApi } from "./budgetApi";

type Call = { method: string; args: unknown[] };
type Result = { data: unknown; error: { message: string } | null; count?: number };

/** A recording stand-in for the Supabase client. Each table answers with whatever its handler returns. */
function fakeClient(handlers: Record<string, (calls: Call[]) => Result>) {
    const log: { table: string; calls: Call[] }[] = [];
    const client = {
        from(table: string) {
            const calls: Call[] = [];
            log.push({ table, calls });
            const builder: any = new Proxy(
                {},
                {
                    get(_t, prop: string) {
                        if (prop === "then") {
                            return (res: (r: Result) => unknown, rej: (e: unknown) => unknown) =>
                                Promise.resolve((handlers[table] ?? (() => ok([])))(calls)).then(res, rej);
                        }
                        return (...args: unknown[]) => {
                            calls.push({ method: prop, args });
                            return builder;
                        };
                    },
                },
            );
            return builder;
        },
    };
    return { client: client as any, log, of: (table: string) => log.filter((l) => l.table === table).map((l) => l.calls) };
}

const ok = (data: unknown): Result => ({ data, error: null });
const has = (calls: Call[], method: string, ...args: unknown[]) =>
    calls.some((c) => c.method === method && JSON.stringify(c.args) === JSON.stringify(args));

describe("supabaseApi.load", () => {
    const rows = {
        envelopes: [{ id: "rent", user_id: "u1", name: "Rent", budgeted: 450000, created_at: "x" }],
        expenses: [{ id: "e1", user_id: "u1", envelope_id: "rent", amount: 450000, date: "2026-12-01", note: null, created_at: "x" }],
        month_income: [{ user_id: "u1", month: "2026-11", income: 1200000 }],
    };
    const handlers = {
        envelopes: () => ok(rows.envelopes),
        expenses: () => ok(rows.expenses),
        month_income: () => ok(rows.month_income),
    };

    it("maps rows to app types", async () => {
        const { client } = fakeClient(handlers);
        const loaded = await supabaseApi(client).load("u1", "2026-12");
        expect(loaded.envelopes).toEqual([{ id: "rent", name: "Rent", budgeted: 450000 }]);
        expect(loaded.expenses).toEqual([{ id: "e1", envelopeId: "rent", amount: 450000, date: "2026-12-01" }]);
        expect(loaded.income).toBe(1200000); // from an earlier month: the latest known income carries forward
    });

    it("asks only for this person's rows, for this month, newest income first", async () => {
        const { client, of } = fakeClient(handlers);
        await supabaseApi(client).load("u1", "2026-12");
        const [env] = of("envelopes");
        const [exp] = of("expenses");
        const [inc] = of("month_income");
        expect(has(env, "eq", "user_id", "u1")).toBe(true);
        expect(has(env, "order", "created_at", { ascending: true })).toBe(true);
        expect(has(exp, "eq", "user_id", "u1")).toBe(true);
        expect(has(exp, "gte", "date", "2026-12-01")).toBe(true);
        expect(has(exp, "lt", "date", "2027-01-01")).toBe(true);
        expect(has(inc, "lte", "month", "2026-12")).toBe(true);
        // "This month only" rows count for their own month and are skipped by later months.
        expect(has(inc, "or", "month.eq.2026-12,one_month.eq.false")).toBe(true);
        expect(has(inc, "order", "month", { ascending: false })).toBe(true);
        expect(has(inc, "limit", 1)).toBe(true);
    });

    it("income is 0 when none was ever set", async () => {
        const { client } = fakeClient({ ...handlers, month_income: () => ok([]) });
        expect((await supabaseApi(client).load("u1", "2026-12")).income).toBe(0);
    });

    it("loads the per-month budgets up to the viewed month (step 5.2)", async () => {
        const { client, of } = fakeClient({
            ...handlers,
            envelope_budgets: () =>
                ok([
                    { user_id: "u1", envelope_id: "rent", month: "2026-10", budgeted: 400000 },
                    { user_id: "u1", envelope_id: "rent", month: "2027-02", budgeted: 999 },
                ]),
        });
        const loaded = await supabaseApi(client).load("u1", "2026-12");
        expect(has(of("envelope_budgets")[0], "eq", "user_id", "u1")).toBe(true);
        expect(has(of("envelope_budgets")[0], "lte", "month", "2026-12")).toBe(true);
        expect(loaded.budgets).toEqual([
            { envelopeId: "rent", month: "2026-10", budgeted: 400000 },
            { envelopeId: "rent", month: "2027-02", budgeted: 999 },
        ]);
    });

    it("turns a database error into an exception with its message", async () => {
        const { client } = fakeClient({ ...handlers, expenses: () => ({ data: null, error: { message: "permission denied" } }) });
        await expect(supabaseApi(client).load("u1", "2026-12")).rejects.toThrow("permission denied");
    });
});

describe("supabaseApi.seed", () => {
    it("writes the envelopes in order and the income, ignoring rows that already exist", async () => {
        const { client, of } = fakeClient({ envelopes: () => ok(null), month_income: () => ok(null) });
        await supabaseApi(client).seed(
            "u1",
            "2026-12",
            [
                { id: "rent", name: "Rent", budgeted: 450000 },
                { id: "fun", name: "Fun", budgeted: 60000 },
            ],
            1200000,
        );
        const upsert = of("envelopes")[0].find((c) => c.method === "upsert")!;
        const [rows, options] = upsert.args as [any[], any];
        expect(options).toEqual({ onConflict: "user_id,id", ignoreDuplicates: true });
        expect(rows.map((r) => [r.id, r.user_id, r.name, r.budgeted])).toEqual([
            ["rent", "u1", "Rent", 450000],
            ["fun", "u1", "Fun", 60000],
        ]);
        expect(new Date(rows[1].created_at).getTime()).toBeGreaterThan(new Date(rows[0].created_at).getTime());

        const inc = of("month_income")[0].find((c) => c.method === "upsert")!;
        expect(inc.args).toEqual([
            { user_id: "u1", month: "2026-12", income: 1200000 },
            { onConflict: "user_id,month", ignoreDuplicates: true },
        ]);
    });

    it("stops and reports if the envelopes cannot be written", async () => {
        const { client, of } = fakeClient({
            envelopes: () => ({ data: null, error: { message: "boom" } }),
            month_income: () => ok(null),
        });
        await expect(supabaseApi(client).seed("u1", "2026-12", [{ id: "a", name: "A", budgeted: 1 }], 5)).rejects.toThrow("boom");
        expect(of("month_income")).toHaveLength(0);
    });
});

describe("supabaseApi.insertExpense", () => {
    it("sends snake_case columns with the owner, and returns the saved row", async () => {
        const { client, of } = fakeClient({
            expenses: () => ok({ id: "new-uuid", user_id: "u1", envelope_id: "fun", amount: 5000, date: "2026-12-13", note: "cinema" }),
        });
        const saved = await supabaseApi(client).insertExpense("u1", { envelopeId: "fun", amount: 5000, date: "2026-12-13", note: "cinema" });
        const insert = of("expenses")[0].find((c) => c.method === "insert")!;
        expect(insert.args).toEqual([{ user_id: "u1", envelope_id: "fun", amount: 5000, date: "2026-12-13", note: "cinema" }]);
        expect(saved).toEqual({ id: "new-uuid", envelopeId: "fun", amount: 5000, date: "2026-12-13", note: "cinema" });
    });

    it("sends a null note when there is none", async () => {
        const { client, of } = fakeClient({
            expenses: () => ok({ id: "i", user_id: "u1", envelope_id: "fun", amount: 1, date: "2026-12-13", note: null }),
        });
        await supabaseApi(client).insertExpense("u1", { envelopeId: "fun", amount: 1, date: "2026-12-13" });
        const insert = of("expenses")[0].find((c) => c.method === "insert")!;
        expect((insert.args[0] as any).note).toBeNull();
    });

    it("throws the database's message when the insert is refused", async () => {
        const { client } = fakeClient({ expenses: () => ({ data: null, error: { message: "violates foreign key constraint" } }) });
        await expect(
            supabaseApi(client).insertExpense("u1", { envelopeId: "nope", amount: 1, date: "2026-12-13" }),
        ).rejects.toThrow("violates foreign key constraint");
    });
});

describe("supabaseApi.insertEnvelope", () => {
    it("sends the chosen id with the owner and returns the saved envelope", async () => {
        const { client, of } = fakeClient({
            envelopes: () => ok({ id: "gifts", user_id: "u1", name: "Gifts", budgeted: 20000, created_at: "x" }),
        });
        const saved = await supabaseApi(client).insertEnvelope("u1", { id: "gifts", name: "Gifts", budgeted: 20000 });
        const insert = of("envelopes")[0].find((c) => c.method === "insert")!;
        expect(insert.args).toEqual([{ id: "gifts", user_id: "u1", name: "Gifts", budgeted: 20000, carry_over: false, carry_from: null }]);
        expect(saved).toEqual({ id: "gifts", name: "Gifts", budgeted: 20000 });
    });

    it("throws the database's message when the id is taken", async () => {
        const { client } = fakeClient({ envelopes: () => ({ data: null, error: { message: "duplicate key value" } }) });
        await expect(supabaseApi(client).insertEnvelope("u1", { id: "rent", name: "Rent", budgeted: 1 })).rejects.toThrow(
            "duplicate key value",
        );
    });
});

describe("supabaseApi.updateEnvelope", () => {
    it("changes the name on the envelope and saves the budget as a row for that month", async () => {
        const { client, of } = fakeClient({
            envelopes: () => ok({ id: "fun", user_id: "u1", name: "Fun money", budgeted: 100000, created_at: "x" }),
            envelope_budgets: () => ok(null),
        });
        const saved = await supabaseApi(client).updateEnvelope("u1", "fun", { name: "Fun money", budgeted: 120000 }, "2026-11");
        const calls = of("envelopes")[0];
        expect(calls.find((c) => c.method === "update")!.args).toEqual([{ name: "Fun money" }]);
        expect(has(calls, "eq", "user_id", "u1")).toBe(true);
        expect(has(calls, "eq", "id", "fun")).toBe(true);
        const upsert = of("envelope_budgets")[0].find((c) => c.method === "upsert")!;
        expect(upsert.args).toEqual([
            { user_id: "u1", envelope_id: "fun", month: "2026-11", budgeted: 120000, one_month: false },
            { onConflict: "user_id,envelope_id,month" },
        ]);
        // The returned envelope carries the budget of that month.
        expect(saved).toEqual({ id: "fun", name: "Fun money", budgeted: 120000 });
    });
});

describe("supabaseApi.deleteEnvelope", () => {
    it("deletes an envelope that has no expenses", async () => {
        const { client, of } = fakeClient({
            expenses: () => ({ data: null, error: null, count: 0 }),
            envelopes: () => ok(null),
        });
        await supabaseApi(client).deleteEnvelope("u1", "fun");
        const count = of("expenses")[0];
        expect(has(count, "eq", "user_id", "u1")).toBe(true);
        expect(has(count, "eq", "envelope_id", "fun")).toBe(true);
        const del = of("envelopes")[0];
        expect(del.some((c) => c.method === "delete")).toBe(true);
        expect(has(del, "eq", "user_id", "u1")).toBe(true);
        expect(has(del, "eq", "id", "fun")).toBe(true);
    });

    it("refuses, and deletes nothing, when the envelope has expenses in any month", async () => {
        const { client, of } = fakeClient({
            expenses: () => ({ data: null, error: null, count: 3 }),
            envelopes: () => ok(null),
        });
        await expect(supabaseApi(client).deleteEnvelope("u1", "fun")).rejects.toThrow(HAS_EXPENSES_MESSAGE);
        expect(of("envelopes")).toHaveLength(0);
    });

    it("reports a failed look-up instead of deleting", async () => {
        const { client, of } = fakeClient({
            expenses: () => ({ data: null, error: { message: "offline" } }),
            envelopes: () => ok(null),
        });
        await expect(supabaseApi(client).deleteEnvelope("u1", "fun")).rejects.toThrow("offline");
        expect(of("envelopes")).toHaveLength(0);
    });
});

describe("supabaseApi.setIncome", () => {
    it("replaces the income of that month", async () => {
        const { client, of } = fakeClient({ month_income: () => ok(null) });
        await supabaseApi(client).setIncome("u1", "2026-12", 2000000);
        const upsert = of("month_income")[0].find((c) => c.method === "upsert")!;
        expect(upsert.args).toEqual([{ user_id: "u1", month: "2026-12", income: 2000000, one_month: false }, { onConflict: "user_id,month" }]);
    });

    it("marks the row \"this month only\" when asked", async () => {
        const { client, of } = fakeClient({ month_income: () => ok(null) });
        await supabaseApi(client).setIncome("u1", "2026-12", 2000000, true);
        const upsert = of("month_income")[0].find((c) => c.method === "upsert")!;
        expect((upsert.args[0] as any).one_month).toBe(true);
    });

    it("throws when the write is refused", async () => {
        const { client } = fakeClient({ month_income: () => ({ data: null, error: { message: "denied" } }) });
        await expect(supabaseApi(client).setIncome("u1", "2026-12", 1)).rejects.toThrow("denied");
    });
});

describe("supabaseApi.subscribe", () => {
    /** A recording stand-in for the Supabase realtime channel. */
    function fakeRealtime() {
        const state = {
            names: [] as string[],
            listeners: [] as { filter: any; callback: () => void }[],
            status: null as null | ((s: string) => void),
            removed: 0,
        };
        const channel: any = {
            on(_type: string, filter: any, callback: () => void) {
                state.listeners.push({ filter, callback });
                return channel;
            },
            subscribe(cb: (s: string) => void) {
                state.status = cb;
                return channel;
            },
        };
        const client: any = {
            channel(name: string) {
                state.names.push(name);
                return channel;
            },
            removeChannel(c: unknown) {
                if (c === channel) state.removed++;
                return Promise.resolve("ok");
            },
        };
        return { client, state };
    }

    it("listens to this person's four tables only", () => {
        const { client, state } = fakeRealtime();
        supabaseApi(client).subscribe("u1", () => {});
        expect(state.names).toEqual(["budget:u1"]);
        expect(state.listeners.map((l) => l.filter)).toEqual(
            ["envelopes", "expenses", "month_income", "envelope_budgets"].map((table) => ({
                event: "*",
                schema: "public",
                table,
                filter: "user_id=eq.u1",
            })),
        );
    });

    it("calls onChange for every change", () => {
        const { client, state } = fakeRealtime();
        const onChange = jest.fn();
        supabaseApi(client).subscribe("u1", onChange);
        state.listeners.forEach((l) => l.callback());
        expect(onChange).toHaveBeenCalledTimes(4);
    });

    it("ignores the first connection, but asks for a reload when the connection comes back", () => {
        const { client, state } = fakeRealtime();
        const onChange = jest.fn();
        supabaseApi(client).subscribe("u1", onChange);
        state.status!("SUBSCRIBED");
        expect(onChange).not.toHaveBeenCalled();
        state.status!("CHANNEL_ERROR");
        state.status!("TIMED_OUT");
        expect(onChange).not.toHaveBeenCalled();
        state.status!("SUBSCRIBED");
        expect(onChange).toHaveBeenCalledTimes(1);
    });

    it("removes the channel when stopped", () => {
        const { client, state } = fakeRealtime();
        const stop = supabaseApi(client).subscribe("u1", () => {});
        stop();
        expect(state.removed).toBe(1);
    });
});

describe("supabaseApi.load (archived envelopes)", () => {
    it("splits archived envelopes from the active ones", async () => {
        const { client } = fakeClient({
            envelopes: () =>
                ok([
                    { id: "rent", user_id: "u1", name: "Rent", budgeted: 1, created_at: "x", archived_at: null },
                    { id: "old", user_id: "u1", name: "Old", budgeted: 2, created_at: "x", archived_at: "2026-12-01T00:00:00Z" },
                ]),
            expenses: () => ok([]),
            month_income: () => ok([]),
        });
        const loaded = await supabaseApi(client).load("u1", "2026-12");
        expect(loaded.envelopes).toEqual([{ id: "rent", name: "Rent", budgeted: 1 }]);
        expect(loaded.archived).toEqual([{ id: "old", name: "Old", budgeted: 2 }]);
    });
});

describe("supabaseApi.updateExpense", () => {
    it("changes this person's expense, including its envelope, and returns the saved row", async () => {
        const { client, of } = fakeClient({
            expenses: () => ok({ id: "e1", user_id: "u1", envelope_id: "fun", amount: 7000, date: "2026-12-12", note: null }),
        });
        const saved = await supabaseApi(client).updateExpense("u1", "e1", { envelopeId: "fun", amount: 7000, date: "2026-12-12" });
        const calls = of("expenses")[0];
        expect(calls.find((c) => c.method === "update")!.args).toEqual([
            { envelope_id: "fun", amount: 7000, date: "2026-12-12", note: null },
        ]);
        expect(has(calls, "eq", "user_id", "u1")).toBe(true);
        expect(has(calls, "eq", "id", "e1")).toBe(true);
        expect(saved).toEqual({ id: "e1", envelopeId: "fun", amount: 7000, date: "2026-12-12" });
    });

    it("throws the database's message when refused", async () => {
        const { client } = fakeClient({ expenses: () => ({ data: null, error: { message: "violates foreign key" } }) });
        await expect(
            supabaseApi(client).updateExpense("u1", "e1", { envelopeId: "nope", amount: 1, date: "2026-12-12" }),
        ).rejects.toThrow("violates foreign key");
    });
});

describe("supabaseApi.deleteExpense", () => {
    it("deletes only this person's expense with this id", async () => {
        const { client, of } = fakeClient({ expenses: () => ok(null) });
        await supabaseApi(client).deleteExpense("u1", "e1");
        const calls = of("expenses")[0];
        expect(calls.some((c) => c.method === "delete")).toBe(true);
        expect(has(calls, "eq", "user_id", "u1")).toBe(true);
        expect(has(calls, "eq", "id", "e1")).toBe(true);
    });
});

describe("supabaseApi.archiveEnvelope / restoreEnvelope", () => {
    it("archive sets a date, restore clears it, both only for this person's envelope", async () => {
        const a = fakeClient({ envelopes: () => ok(null) });
        await supabaseApi(a.client).archiveEnvelope("u1", "fun");
        const up = a.of("envelopes")[0].find((c) => c.method === "update")!;
        expect(typeof (up.args[0] as any).archived_at).toBe("string");
        expect(has(a.of("envelopes")[0], "eq", "user_id", "u1")).toBe(true);
        expect(has(a.of("envelopes")[0], "eq", "id", "fun")).toBe(true);

        const r = fakeClient({ envelopes: () => ok(null) });
        await supabaseApi(r.client).restoreEnvelope("u1", "fun");
        expect(r.of("envelopes")[0].find((c) => c.method === "update")!.args).toEqual([{ archived_at: null }]);
    });
});

describe("step 5.0: carry-over in the API", () => {
    it("reads the switch from the row, and loads earlier months only for envelopes that carry over", async () => {
        const rows = [
            { id: "fun", user_id: "u1", name: "Fun", budgeted: 1, created_at: "x", archived_at: null, carry_over: true, carry_from: "2026-10" },
            { id: "rent", user_id: "u1", name: "Rent", budgeted: 2, created_at: "x", archived_at: null, carry_over: false, carry_from: null },
        ];
        const r = fakeClient({ envelopes: () => ok(rows), expenses: () => ok([]), month_income: () => ok([]) });
        const loaded = await supabaseApi(r.client).load("u1", "2026-12");
        expect(loaded.envelopes[0]).toEqual({ id: "fun", name: "Fun", budgeted: 1, carryOver: true, carryFrom: "2026-10" });
        expect(loaded.envelopes[1]).toEqual({ id: "rent", name: "Rent", budgeted: 2 });
        const past = r.of("expenses")[1];
        expect(has(past, "in", "envelope_id", ["fun"])).toBe(true);
        expect(has(past, "gte", "date", "2026-10-01")).toBe(true);
        expect(has(past, "lt", "date", "2026-12-01")).toBe(true);
    });

    it("asks for no history when nothing carries over", async () => {
        const r = fakeClient({ envelopes: () => ok([]), expenses: () => ok([]), month_income: () => ok([]) });
        await supabaseApi(r.client).load("u1", "2026-12");
        expect(r.of("expenses")).toHaveLength(1);
    });

    it("writes the switch only when the change includes it", async () => {
        const a = fakeClient({ envelopes: () => ok({ id: "fun", name: "Fun", budgeted: 1 }) });
        await supabaseApi(a.client).updateEnvelope("u1", "fun", { name: "Fun", budgeted: 1 }, "2026-12");
        expect(a.of("envelopes")[0]!.find((c) => c.method === "update")!.args).toEqual([{ name: "Fun" }]);

        const b = fakeClient({ envelopes: () => ok({ id: "fun", name: "Fun", budgeted: 1 }) });
        await supabaseApi(b.client).updateEnvelope("u1", "fun", { name: "Fun", budgeted: 1, carryOver: true, carryFrom: "2026-12" }, "2026-12");
        expect(b.of("envelopes")[0]!.find((c) => c.method === "update")!.args).toEqual([
            { name: "Fun", carry_over: true, carry_from: "2026-12" },
        ]);

        const d = fakeClient({ envelopes: () => ok({ id: "fun", name: "Fun", budgeted: 1 }) });
        await supabaseApi(d.client).updateEnvelope("u1", "fun", { name: "Fun", budgeted: 1, carryOver: false }, "2026-12");
        expect(d.of("envelopes")[0]!.find((c) => c.method === "update")!.args).toEqual([
            { name: "Fun", carry_over: false, carry_from: null },
        ]);
    });
});
