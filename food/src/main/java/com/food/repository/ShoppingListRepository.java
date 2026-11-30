package com.food.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.food.model.ShoppingList;

public interface ShoppingListRepository extends JpaRepository<ShoppingList, Long> {
}
