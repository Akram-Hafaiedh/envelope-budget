import { supabaseProfileApi } from "./profileApi";

function fakeClient(result: { data: unknown; error: { message: string } | null }) {
    const calls: { method: string; args: unknown[] }[] = [];
    const builder: any = new Proxy(
        {},
        {
            get(_t, prop: string) {
                if (prop === "then") return (res: (r: unknown) => unknown) => Promise.resolve(result).then(res);
                return (...args: unknown[]) => {
                    calls.push({ method: prop, args });
                    if (prop === "maybeSingle") return Promise.resolve(result);
                    return builder;
                };
            },
        },
    );
    const client: any = { from: (table: string) => (calls.push({ method: "from", args: [table] }), builder) };
    return { client, calls };
}

describe("supabaseProfileApi.load", () => {
    it("reads this person's row", async () => {
        const { client, calls } = fakeClient({ data: { user_id: "u1", display_name: "Akram", theme: "dark", updated_at: "x" }, error: null });
        const profile = await supabaseProfileApi(client).load("u1");
        expect(profile).toEqual({ displayName: "Akram", theme: "dark", currency: "TND" });
        expect(calls).toContainEqual({ method: "from", args: ["profiles"] });
        expect(calls).toContainEqual({ method: "eq", args: ["user_id", "u1"] });
    });

    it("returns null when there is no row yet", async () => {
        const { client } = fakeClient({ data: null, error: null });
        expect(await supabaseProfileApi(client).load("u1")).toBeNull();
    });

    it("turns an unknown theme into system", async () => {
        const { client } = fakeClient({ data: { user_id: "u1", display_name: "", theme: "neon", updated_at: "x" }, error: null });
        expect((await supabaseProfileApi(client).load("u1"))?.theme).toBe("system");
    });

    it("throws the database message", async () => {
        const { client } = fakeClient({ data: null, error: { message: "boom" } });
        await expect(supabaseProfileApi(client).load("u1")).rejects.toThrow("boom");
    });
});

describe("supabaseProfileApi.save", () => {
    it("upserts the row of this person", async () => {
        const { client, calls } = fakeClient({ data: null, error: null });
        await supabaseProfileApi(client).save("u1", { displayName: "Akram", theme: "light", currency: "EUR" });
        const upsert = calls.find((c) => c.method === "upsert");
        expect(upsert?.args[0]).toMatchObject({ user_id: "u1", display_name: "Akram", theme: "light", currency: "EUR" });
    });

    it("throws the database message", async () => {
        const { client } = fakeClient({ data: null, error: { message: "denied" } });
        await expect(supabaseProfileApi(client).save("u1", { displayName: "", theme: "system", currency: "TND" })).rejects.toThrow("denied");
    });
});
