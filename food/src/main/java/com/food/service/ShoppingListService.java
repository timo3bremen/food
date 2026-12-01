package com.food.service;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.food.live.ChangeEvent;
import com.food.model.Ingredient;
import com.food.model.Recipe;
import com.food.model.ShoppingItem;
import com.food.model.ShoppingList;
import com.food.repository.RecipeRepository;
import com.food.repository.ShoppingItemRepository;
import com.food.repository.ShoppingListRepository;
import com.food.web.dto.Dtos.AddRecipeRequest;
import com.food.web.dto.Dtos.ItemDto;
import com.food.web.dto.Dtos.ItemPatch;
import com.food.web.dto.Dtos.ItemRequest;
import com.food.web.dto.Dtos.ListDto;
import com.food.web.dto.Dtos.ListRequest;
import com.food.web.dto.Dtos.ListSummaryDto;

@Service
@Transactional
public class ShoppingListService {

	private final ShoppingListRepository lists;
	private final ShoppingItemRepository items;
	private final RecipeRepository recipes;
	private final ApplicationEventPublisher events;

	public ShoppingListService(ShoppingListRepository lists, ShoppingItemRepository items, RecipeRepository recipes,
			ApplicationEventPublisher events) {
		this.lists = lists;
		this.items = items;
		this.recipes = recipes;
		this.events = events;
	}

	// ---------- Listen ----------

	@Transactional(readOnly = true)
	public List<ListSummaryDto> list() {
		return lists.findAll().stream()
				.sorted(Comparator.comparing(ShoppingList::getName, String.CASE_INSENSITIVE_ORDER))
				.map(l -> new ListSummaryDto(l.getId(), l.getName(),
						(int) l.getItems().stream().filter(i -> !i.isChecked()).count(),
						l.getItems().size(), l.getUpdatedAt()))
				.toList();
	}

	@Transactional(readOnly = true)
	public ListDto get(Long id) {
		return toDto(find(id));
	}

	public ListDto create(ListRequest request, String user) {
		ShoppingList list = new ShoppingList();
		list.setName(request.name().trim());
		lists.save(list);
		changed(list, user);
		return toDto(list);
	}

	public ListDto rename(Long id, ListRequest request, String user) {
		ShoppingList list = find(id);
		list.setName(request.name().trim());
		changed(list, user);
		return toDto(list);
	}

	public void delete(Long id, String user) {
		ShoppingList list = find(id);
		lists.delete(list);
		events.publishEvent(new ChangeEvent(ChangeEvent.LIST, id, user));
	}

	// ---------- Einträge ----------

	public ItemDto addItem(Long listId, ItemRequest request, String user) {
		ShoppingList list = find(listId);
		ShoppingItem item = newItem(list, request.name(), request.quantity(), user);
		items.save(item);
		changed(list, user);
		return toDto(item);
	}

	public ItemDto updateItem(Long itemId, ItemPatch patch, String user) {
		ShoppingItem item = items.findById(itemId).orElseThrow(() -> new NotFoundException("Eintrag", itemId));
		if (patch.name() != null) {
			if (patch.name().isBlank()) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name darf nicht leer sein");
			}
			item.setName(patch.name().trim());
		}
		if (patch.quantity() != null) {
			item.setQuantity(blankToNull(patch.quantity()));
		}
		if (patch.checked() != null && patch.checked() != item.isChecked()) {
			item.setChecked(patch.checked());
			item.setCheckedBy(patch.checked() ? user : null);
			item.setCheckedAt(patch.checked() ? Instant.now() : null);
		}
		changed(item.getList(), user);
		return toDto(item);
	}

	public void deleteItem(Long itemId, String user) {
		ShoppingItem item = items.findById(itemId).orElseThrow(() -> new NotFoundException("Eintrag", itemId));
		ShoppingList list = item.getList();
		list.getItems().remove(item);
		changed(list, user);
	}

	/** Entfernt alle abgehakten Einträge ("Einkauf erledigt"). */
	public ListDto clearChecked(Long listId, String user) {
		ShoppingList list = find(listId);
		if (list.getItems().removeIf(ShoppingItem::isChecked)) {
			changed(list, user);
		}
		return toDto(list);
	}

	/**
	 * Setzt die Zutaten eines Rezepts auf die Liste (alle oder nur die ausgewählten), bei Bedarf auf andere Portionen
	 * umgerechnet.
	 */
	public ListDto addRecipe(Long listId, AddRecipeRequest request, String user) {
		ShoppingList list = find(listId);
		Recipe recipe = recipes.findById(request.recipeId())
				.orElseThrow(() -> new NotFoundException("Rezept", request.recipeId()));
		double factor = 1.0;
		if (request.servings() != null && recipe.getServings() != null && recipe.getServings() > 0) {
			factor = request.servings() / (double) recipe.getServings();
		}
		List<Ingredient> all = recipe.getIngredients();
		for (int i = 0; i < all.size(); i++) {
			if (request.ingredients() != null && !request.ingredients().contains(i)) {
				continue;
			}
			Ingredient ingredient = all.get(i);
			Double amount = ingredient.getAmount() == null ? null : ingredient.getAmount() * factor;
			Double amountMax = ingredient.getAmountMax() == null ? null : ingredient.getAmountMax() * factor;
			ShoppingItem item = newItem(list, ingredient.getName(),
					Quantities.format(amount, amountMax, ingredient.getUnit()), user);
			item.setFromRecipe(recipe.getName());
		}
		changed(list, user);
		return toDto(list);
	}

	// ---------- Hilfen ----------

	private ShoppingItem newItem(ShoppingList list, String name, String quantity, String user) {
		ShoppingItem item = new ShoppingItem();
		item.setList(list);
		item.setName(name.trim());
		item.setQuantity(blankToNull(quantity));
		item.setAddedBy(user);
		item.setPosition(list.getItems().stream().mapToInt(ShoppingItem::getPosition).max().orElse(-1) + 1);
		list.getItems().add(item);
		return item;
	}

	private ShoppingList find(Long id) {
		return lists.findById(id).orElseThrow(() -> new NotFoundException("Einkaufsliste", id));
	}

	private void changed(ShoppingList list, String user) {
		list.touch();
		events.publishEvent(new ChangeEvent(ChangeEvent.LIST, list.getId(), user));
	}

	private static String blankToNull(String s) {
		return s == null || s.isBlank() ? null : s.trim();
	}

	private ListDto toDto(ShoppingList list) {
		return new ListDto(list.getId(), list.getName(), list.getItems().stream().map(this::toDto).toList(),
				list.getUpdatedAt());
	}

	private ItemDto toDto(ShoppingItem i) {
		return new ItemDto(i.getId(), i.getName(), i.getQuantity(), i.isChecked(), i.getFromRecipe(), i.getAddedBy(),
				i.getCheckedBy(), i.getCreatedAt(), i.getCheckedAt());
	}
}
