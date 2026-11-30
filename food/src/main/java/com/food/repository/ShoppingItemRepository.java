package com.food.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.food.model.ShoppingItem;

public interface ShoppingItemRepository extends JpaRepository<ShoppingItem, Long> {
}
