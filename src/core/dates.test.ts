import { dayTitle, daysLeftInMonth, monthTitle } from "./dates";

describe("dates", () => {
    it("names the month", () => {
        expect(monthTitle("2026-12")).toBe("December 2026");
        expect(monthTitle("2027-01")).toBe("January 2027");
    });

    it("names the day without a leading zero", () => {
        expect(dayTitle("2026-12-05")).toBe("5 December");
        expect(dayTitle("2026-12-15")).toBe("15 December");
    });

    it("counts the days left after today", () => {
        expect(daysLeftInMonth("2026-12-13")).toBe(18);
        expect(daysLeftInMonth("2026-12-31")).toBe(0);
        expect(daysLeftInMonth("2028-02-10")).toBe(19);
    });
});
