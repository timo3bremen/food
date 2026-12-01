package com.food.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Mengenangaben für die Anzeige, deutsches Zahlenformat ("1,5 kg"). */
final class Quantities {

	private Quantities() {
	}

	/** "500 g", "1,5–2 EL", "2", "Prise" oder null. {@code amountMax} nur bei Spannen. */
	static String format(Double amount, Double amountMax, String unit) {
		String a = amount == null ? null : formatAmount(amount);
		if (a != null && amountMax != null && !formatAmount(amountMax).equals(a)) {
			a = a + "–" + formatAmount(amountMax);
		}
		String u = unit == null || unit.isBlank() ? null : unit.trim();
		if (a == null) {
			return u;
		}
		return u == null ? a : a + " " + u;
	}

	static String formatAmount(double value) {
		BigDecimal rounded = BigDecimal.valueOf(value).setScale(2, RoundingMode.HALF_UP).stripTrailingZeros();
		return rounded.toPlainString().replace('.', ',');
	}
}
