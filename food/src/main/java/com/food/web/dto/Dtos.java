package com.food.web.dto;

import java.time.Instant;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/** Datenobjekte der REST-API. */
public final class Dtos {

	private Dtos() {
	}

	// ---------- Einkaufslisten ----------

	public record ListSummaryDto(Long id, String name, int openCount, int totalCount, Instant updatedAt) {
	}

	public record ListDto(Long id, String name, List<ItemDto> items, Instant updatedAt) {
	}

	public record ListRequest(@NotBlank @Size(max = 200) String name) {
	}

	public record ItemDto(
			Long id,
			String name,
			String quantity,
			boolean checked,
			String fromRecipe,
			String addedBy,
			String checkedBy,
			Instant createdAt,
			Instant checkedAt) {
	}

	public record ItemRequest(@NotBlank @Size(max = 200) String name, @Size(max = 100) String quantity) {
	}

	/** Nur gesetzte Felder werden geändert. Leere Menge ("") löscht die Menge. */
	public record ItemPatch(@Size(min = 1, max = 200) String name, @Size(max = 100) String quantity, Boolean checked) {
	}

	/**
	 * Zutaten eines Rezepts auf die Liste setzen, optional umgerechnet auf andere Portionen.
	 * {@code ingredients}: Positionen (ab 0) der gewünschten Zutaten im Rezept; fehlt sie, kommen alle Zutaten auf die Liste.
	 */
	public record AddRecipeRequest(
			@NotNull Long recipeId,
			@Positive @Max(1000) Integer servings,
			@Size(max = 1000) List<@NotNull @PositiveOrZero Integer> ingredients) {
	}

	// ---------- Rezepte ----------

	public record RecipeSummaryDto(
			Long id,
			String name,
			Integer servings,
			Integer prepMinutes,
			int ingredientCount,
			Instant updatedAt) {
	}

	public record RecipeDto(
			Long id,
			String name,
			String description,
			Integer servings,
			Integer prepMinutes,
			String instructions,
			String sourceUrl,
			List<IngredientDto> ingredients,
			String createdBy,
			Instant createdAt,
			Instant updatedAt) {
	}

	public record IngredientDto(
			@NotBlank @Size(max = 200) String name,
			@PositiveOrZero Double amount,
			/** Obergrenze bei Spannen ("1,5–2 EL"), sonst null. */
			@PositiveOrZero Double amountMax,
			@Size(max = 50) String unit) {
	}

	public record RecipeRequest(
			@NotBlank @Size(max = 200) String name,
			@Size(max = 10000) String description,
			@Positive @Max(1000) Integer servings,
			@PositiveOrZero @Max(100000) Integer prepMinutes,
			@Size(max = 50000) String instructions,
			@Size(max = 1000) String sourceUrl,
			@Size(max = 200) List<@Valid IngredientDto> ingredients) {
	}
}
