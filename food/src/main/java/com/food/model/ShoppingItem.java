package com.food.model;

import java.time.Instant;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Eintrag auf einer Einkaufsliste. */
@Entity
@Table(name = "shopping_item")
@Getter
@Setter
@NoArgsConstructor
public class ShoppingItem {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "list_id", nullable = false)
	private ShoppingList list;

	@Column(nullable = false, length = 200)
	private String name;

	/** Freitext, z. B. "500 g" oder "2 Packungen". */
	@Column(length = 100)
	private String quantity;

	@Column(nullable = false)
	private boolean checked;

	/** Reihenfolge innerhalb der Liste (neue Einträge hinten). */
	@Column(nullable = false)
	private int position;

	/** Name des Rezepts, aus dem der Eintrag stammt (nur zur Anzeige). */
	@Column(length = 200)
	private String fromRecipe;

	@Column(length = 100)
	private String addedBy;

	@Column(length = 100)
	private String checkedBy;

	private Instant checkedAt;

	@CreationTimestamp
	@Column(nullable = false, updatable = false)
	private Instant createdAt;
}
