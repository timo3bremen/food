package com.food.web;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.food.service.ShoppingListService;
import com.food.web.dto.Dtos.AddRecipeRequest;
import com.food.web.dto.Dtos.ItemDto;
import com.food.web.dto.Dtos.ItemPatch;
import com.food.web.dto.Dtos.ItemRequest;
import com.food.web.dto.Dtos.ListDto;
import com.food.web.dto.Dtos.ListRequest;
import com.food.web.dto.Dtos.ListSummaryDto;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api")
public class ShoppingListController {

	private final ShoppingListService service;

	public ShoppingListController(ShoppingListService service) {
		this.service = service;
	}

	@GetMapping("/lists")
	public List<ListSummaryDto> lists() {
		return service.list();
	}

	@PostMapping("/lists")
	@ResponseStatus(HttpStatus.CREATED)
	public ListDto create(@Valid @RequestBody ListRequest request, Authentication auth) {
		return service.create(request, auth.getName());
	}

	@GetMapping("/lists/{id}")
	public ListDto get(@PathVariable Long id) {
		return service.get(id);
	}

	@PutMapping("/lists/{id}")
	public ListDto rename(@PathVariable Long id, @Valid @RequestBody ListRequest request, Authentication auth) {
		return service.rename(id, request, auth.getName());
	}

	@DeleteMapping("/lists/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id, Authentication auth) {
		service.delete(id, auth.getName());
	}

	@PostMapping("/lists/{id}/items")
	@ResponseStatus(HttpStatus.CREATED)
	public ItemDto addItem(@PathVariable Long id, @Valid @RequestBody ItemRequest request, Authentication auth) {
		return service.addItem(id, request, auth.getName());
	}

	@PostMapping("/lists/{id}/clear-checked")
	public ListDto clearChecked(@PathVariable Long id, Authentication auth) {
		return service.clearChecked(id, auth.getName());
	}

	@PostMapping("/lists/{id}/recipes")
	public ListDto addRecipe(@PathVariable Long id, @Valid @RequestBody AddRecipeRequest request,
			Authentication auth) {
		return service.addRecipe(id, request, auth.getName());
	}

	@PatchMapping("/items/{id}")
	public ItemDto updateItem(@PathVariable Long id, @Valid @RequestBody ItemPatch patch, Authentication auth) {
		return service.updateItem(id, patch, auth.getName());
	}

	@DeleteMapping("/items/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteItem(@PathVariable Long id, Authentication auth) {
		service.deleteItem(id, auth.getName());
	}
}
