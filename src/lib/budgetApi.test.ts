import { supabaseApi } from "./budgetApi";

type Call = { method: string; args: unknown[] };
type Result = { data: unknown; error: { message: string } | null };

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
                                Promise.resolve(handlers[table](calls)).then(res, rej);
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
        expect(has(inc, "order", "month", { ascending: false })).toBe(true);
        expect(has(inc, "limit", 1)).toBe(true);
    });

    it("income is 0 when none was ever set", async () => {
        const { client } = fakeClient({ ...handlers, month_income: () => ok([]) });
        expect((await supabaseApi(client).load("u1", "2026-12")).income).toBe(0);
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
