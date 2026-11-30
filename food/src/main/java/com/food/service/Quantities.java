package com.food.service;

import java.math.BigDecimal;
import java.math.RoundingMode;

/** Mengenangaben für die Anzeige, deutsches Zahlenformat ("1,5 kg"). */
final class Quantities {

	private Quantities() {
	}

	static String format(Double amount, String unit) {
		String a = amount == null ? null : formatAmount(amount);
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
