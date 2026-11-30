package com.food.web;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.food.service.RecipeService;
import com.food.web.dto.Dtos.RecipeDto;
import com.food.web.dto.Dtos.RecipeRequest;
import com.food.web.dto.Dtos.RecipeSummaryDto;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/recipes")
public class RecipeController {

	private final RecipeService service;

	public RecipeController(RecipeService service) {
		this.service = service;
	}

	@GetMapping
	public List<RecipeSummaryDto> list() {
		return service.list();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public RecipeDto create(@Valid @RequestBody RecipeRequest request, Authentication auth) {
		return service.create(request, auth.getName());
	}

	@GetMapping("/{id}")
	public RecipeDto get(@PathVariable Long id) {
		return service.get(id);
	}

	@PutMapping("/{id}")
	public RecipeDto update(@PathVariable Long id, @Valid @RequestBody RecipeRequest request, Authentication auth) {
		return service.update(id, request, auth.getName());
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void delete(@PathVariable Long id, Authentication auth) {
		service.delete(id, auth.getName());
	}
}
