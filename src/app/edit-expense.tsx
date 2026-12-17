import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { ExpenseForm } from "../components/ExpenseForm";
import { amountToText } from "../core/envelopeForm";
import { useBudget } from "../hooks/useBudget";
import { fonts, useTheme } from "../hooks/useTheme";
import { useT } from "../hooks/useT";
import { removeExpense, updateExpense } from "../lib/budgetStore";

export default function EditExpenseScreen() {
    const c = useTheme();
    const { t } = useT();
    const { id } = useLocalSearchParams<{ id?: string }>();
    const { expenses } = useBudget();
    const expense = expenses.find((e) => e.id === id);

    if (!expense) {
        return (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.bg, padding: 24 }}>
                <Text style={{ color: c.muted, fontFamily: fonts.semibold, fontSize: 15 }}>{t("exp.gone")}</Text>
            </View>
        );
    }
    return (
        <ExpenseForm
            key={expense.id}
            title={t("exp.edit")}
            original={expense}
            initial={{ amount: amountToText(expense.amount), note: expense.note ?? "", envelopeId: expense.envelopeId, date: expense.date }}
            submitLabel={t("exp.saveChanges")}
            onSubmit={(values) => updateExpense(expense.id, values)}
            onDelete={() => removeExpense(expense.id)}
        />
    );
}
