package com.food.service;

import java.util.Comparator;
import java.util.List;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.food.live.ChangeEvent;
import com.food.model.Ingredient;
import com.food.model.Recipe;
import com.food.repository.RecipeRepository;
import com.food.web.dto.Dtos.IngredientDto;
import com.food.web.dto.Dtos.RecipeDto;
import com.food.web.dto.Dtos.RecipeRequest;
import com.food.web.dto.Dtos.RecipeSummaryDto;

@Service
@Transactional
public class RecipeService {

	private final RecipeRepository recipes;
	private final ApplicationEventPublisher events;

	public RecipeService(RecipeRepository recipes, ApplicationEventPublisher events) {
		this.recipes = recipes;
		this.events = events;
	}

	@Transactional(readOnly = true)
	public List<RecipeSummaryDto> list() {
		return recipes.findAll().stream()
				.sorted(Comparator.comparing(Recipe::getName, String.CASE_INSENSITIVE_ORDER))
				.map(r -> new RecipeSummaryDto(r.getId(), r.getName(), r.getServings(), r.getPrepMinutes(),
						r.getIngredients().size(), r.getUpdatedAt()))
				.toList();
	}

	@Transactional(readOnly = true)
	public RecipeDto get(Long id) {
		return toDto(find(id));
	}

	public RecipeDto create(RecipeRequest request, String user) {
		Recipe recipe = new Recipe();
		recipe.setCreatedBy(user);
		apply(recipe, request);
		recipes.save(recipe);
		events.publishEvent(new ChangeEvent(ChangeEvent.RECIPE, recipe.getId(), user));
		return toDto(recipe);
	}

	public RecipeDto update(Long id, RecipeRequest request, String user) {
		Recipe recipe = find(id);
		apply(recipe, request);
		recipe.touch();
		events.publishEvent(new ChangeEvent(ChangeEvent.RECIPE, id, user));
		return toDto(recipe);
	}

	public void delete(Long id, String user) {
		recipes.delete(find(id));
		events.publishEvent(new ChangeEvent(ChangeEvent.RECIPE, id, user));
	}

	private void apply(Recipe recipe, RecipeRequest r) {
		recipe.setName(r.name().trim());
		recipe.setDescription(blankToNull(r.description()));
		recipe.setServings(r.servings());
		recipe.setPrepMinutes(r.prepMinutes());
		recipe.setInstructions(blankToNull(r.instructions()));
		recipe.setSourceUrl(blankToNull(r.sourceUrl()));
		recipe.getIngredients().clear();
		if (r.ingredients() != null) {
			for (IngredientDto i : r.ingredients()) {
				// Obergrenze nur bei echter Spanne ("2–3"), "2–2" oder "3–2" wird zu einer einfachen Menge.
				Double max = i.amount() != null && i.amountMax() != null && i.amountMax() > i.amount() ? i.amountMax() : null;
				recipe.getIngredients().add(new Ingredient(i.name().trim(), i.amount(), max, blankToNull(i.unit())));
			}
		}
	}

	private Recipe find(Long id) {
		return recipes.findById(id).orElseThrow(() -> new NotFoundException("Rezept", id));
	}

	private static String blankToNull(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}

	private RecipeDto toDto(Recipe r) {
		return new RecipeDto(r.getId(), r.getName(), r.getDescription(), r.getServings(), r.getPrepMinutes(),
				r.getInstructions(), r.getSourceUrl(),
				r.getIngredients().stream().map(i -> new IngredientDto(i.getName(), i.getAmount(), i.getAmountMax(), i.getUnit())).toList(),
				r.getCreatedBy(), r.getCreatedAt(), r.getUpdatedAt());
	}
}
