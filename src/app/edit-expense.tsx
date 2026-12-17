import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

import { ExpenseForm } from "../components/ExpenseForm";
import { amountToText } from "../core/envelopeForm";
import { useBudget } from "../hooks/useBudget";
import { fonts, useTheme } from "../hooks/useTheme";
import { removeExpense, updateExpense } from "../lib/budgetStore";

export default function EditExpenseScreen() {
    const c = useTheme();
    const { id } = useLocalSearchParams<{ id?: string }>();
    const { expenses } = useBudget();
    const expense = expenses.find((e) => e.id === id);

    if (!expense) {
        return (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: c.bg, padding: 24 }}>
                <Text style={{ color: c.muted, fontFamily: fonts.semibold, fontSize: 15 }}>This expense no longer exists.</Text>
            </View>
        );
    }
    return (
        <ExpenseForm
            key={expense.id}
            title="Edit expense"
            original={expense}
            initial={{ amount: amountToText(expense.amount), note: expense.note ?? "", envelopeId: expense.envelopeId, date: expense.date }}
            submitLabel="Save changes"
            onSubmit={(values) => updateExpense(expense.id, values)}
            onDelete={() => removeExpense(expense.id)}
        />
    );
}
