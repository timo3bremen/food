package com.food.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Zutat eines Rezepts, z. B. 500 | g | Hackfleisch. Menge und Einheit sind optional ("Salz"). */
@Embeddable
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Ingredient {

	@Column(nullable = false, length = 200)
	private String name;

	/** Menge für die im Rezept angegebene Portionenzahl, wird beim Umrechnen skaliert. */
	private Double amount;

	/** Obergrenze bei Spannen ("1,5–2 EL"), sonst null. Wird wie {@code amount} skaliert. */
	private Double amountMax;

	@Column(length = 50)
	private String unit;
}
