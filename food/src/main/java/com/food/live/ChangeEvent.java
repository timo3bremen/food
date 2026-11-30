package com.food.live;

/**
 * Meldung an alle verbundenen Clients, dass sich etwas geändert hat. Die Clients laden die
 * betroffenen Daten daraufhin selbst neu, das Event enthält bewusst keine Inhalte.
 *
 * @param topic "list" (Einkaufsliste inkl. Einträge) oder "recipe"
 * @param id    ID der Liste bzw. des Rezepts (auch bei gelöschten)
 * @param by    Benutzer, der die Änderung gemacht hat
 */
public record ChangeEvent(String topic, Long id, String by) {

	public static final String LIST = "list";
	public static final String RECIPE = "recipe";
}
