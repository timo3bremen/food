package com.food.model;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.hibernate.annotations.CreationTimestamp;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderColumn;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "recipe")
@Getter
@Setter
@NoArgsConstructor
public class Recipe {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(nullable = false, length = 200)
	private String name;

	@Column(columnDefinition = "text")
	private String description;

	/** Portionen, auf die sich die Zutatenmengen beziehen. */
	private Integer servings;

	/** Zubereitungszeit in Minuten. */
	private Integer prepMinutes;

	/** Zubereitungsschritte, ein Schritt pro Absatz. */
	@Column(columnDefinition = "text")
	private String instructions;

	@Column(length = 1000)
	private String sourceUrl;

	@ElementCollection
	@CollectionTable(name = "recipe_ingredient", joinColumns = @JoinColumn(name = "recipe_id"))
	@OrderColumn(name = "position")
	private List<Ingredient> ingredients = new ArrayList<>();

	@Column(length = 100)
	private String createdBy;

	@CreationTimestamp
	@Column(nullable = false, updatable = false)
	private Instant createdAt;

	@Column(nullable = false)
	private Instant updatedAt = Instant.now();

	public void touch() {
		updatedAt = Instant.now();
	}
}
