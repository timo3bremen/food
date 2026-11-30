package com.food.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Einkaufsliste, z. B. "Wocheneinkauf" oder "Drogerie". Alle Benutzer sehen alle Listen. */
@Entity
@Table(name = "shopping_list")
@Getter
@Setter
@NoArgsConstructor
public class ShoppingList {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 200)
	private String name;

	@OneToMany(mappedBy = "list", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("position ASC, id ASC")
	private List<ShoppingItem> items = new ArrayList<>();

	@CreationTimestamp
	@Column(nullable = false, updatable = false)
	private Instant createdAt;

	/** Letzte Änderung an der Liste oder einem ihrer Einträge. */
	@Column(nullable = false)
	private Instant updatedAt = Instant.now();

	public void touch() {
		updatedAt = Instant.now();
	}
}
