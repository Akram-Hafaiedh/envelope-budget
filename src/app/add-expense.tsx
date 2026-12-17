import { useLocalSearchParams } from "expo-router";

import { ExpenseForm } from "../components/ExpenseForm";
import { useBudget } from "../hooks/useBudget";
import { useT } from "../hooks/useT";
import { addExpense } from "../lib/budgetStore";

export default function AddExpenseScreen() {
    const { envelope: preselected } = useLocalSearchParams<{ envelope?: string }>();
    const { envelopes } = useBudget();
    const { t } = useT();
    const envelopeId = preselected && envelopes.some((e) => e.id === preselected) ? preselected : null;
    return (
        <ExpenseForm
            title={t("exp.add")}
            initial={{ envelopeId }}
            submitLabel={t("exp.save")}
            showAmountInButton
            onSubmit={async (expense) => {
                const r = await addExpense(expense);
                return r.ok ? { ok: true } : r;
            }}
        />
    );
}
