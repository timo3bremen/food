package com.food;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class ApiIntegrationTest {

	private static final ParameterizedTypeReference<Map<String, Object>> MAP = new ParameterizedTypeReference<>() {
	};

	private static final ParameterizedTypeReference<List<Map<String, Object>>> LIST = new ParameterizedTypeReference<>() {
	};

	@Value("${local.server.port}")
	int port;

	RestClient client;

	@BeforeEach
	void setUp() {
		client = RestClient.builder().baseUrl("http://localhost:" + port).build();
	}

	@Test
	void healthIsPublic() {
		Map<String, Object> health = client.get().uri("/api/health").retrieve().body(MAP);
		assertThat(health).containsEntry("status", "ok");
	}

	@Test
	void apiRequiresLogin() {
		assertThatThrownBy(() -> client.get().uri("/api/lists").retrieve().toBodilessEntity())
				.isInstanceOfSatisfying(HttpClientErrorException.class,
						e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
	}

	@Test
	void wrongPasswordIsRejected() {
		assertThatThrownBy(() -> client.post().uri("/api/auth/login")
				.contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("username", "tester", "password", "falsch"))
				.retrieve().toBodilessEntity())
				.isInstanceOfSatisfying(HttpClientErrorException.class,
						e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
	}

	@Test
	void shoppingListFlow() {
		String timo = login("tester", "test-passwort");
		String anna = login("anna", "anna-passwort");

		Map<String, Object> list = post(timo, "/api/lists", Map.of("name", "Wocheneinkauf"));
		long listId = id(list);

		Map<String, Object> milk = post(timo, "/api/lists/" + listId + "/items", Map.of("name", "Milch", "quantity", "2 l"));
		post(timo, "/api/lists/" + listId + "/items", Map.of("name", " Brot "));

		// Anna hakt die Milch ab
		Map<String, Object> checked = client.patch().uri("/api/items/{id}", id(milk))
				.header(HttpHeaders.AUTHORIZATION, bearer(anna))
				.contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("checked", true))
				.retrieve().body(MAP);
		assertThat(checked).containsEntry("checked", true).containsEntry("checkedBy", "anna")
				.containsEntry("addedBy", "tester").containsEntry("quantity", "2 l");

		List<Map<String, Object>> overview = get(timo, "/api/lists", LIST);
		assertThat(overview).singleElement().satisfies(l -> {
			assertThat(l).containsEntry("name", "Wocheneinkauf").containsEntry("openCount", 1)
					.containsEntry("totalCount", 2);
		});

		// Erledigte entfernen
		Map<String, Object> afterClear = post(timo, "/api/lists/" + listId + "/clear-checked", null);
		assertThat(items(afterClear)).extracting(i -> i.get("name")).containsExactly("Brot");

		// Liste löschen
		client.delete().uri("/api/lists/{id}", listId).header(HttpHeaders.AUTHORIZATION, bearer(timo))
				.retrieve().toBodilessEntity();
		assertThatThrownBy(() -> get(timo, "/api/lists/" + listId, MAP))
				.isInstanceOfSatisfying(HttpClientErrorException.class,
						e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.NOT_FOUND));
	}

	@Test
	void recipeToShoppingList() {
		String token = login("tester", "test-passwort");

		Map<String, Object> recipe = post(token, "/api/recipes", Map.of(
				"name", "Pfannkuchen",
				"servings", 2,
				"instructions", "Alles verrühren.\n\nIn der Pfanne ausbacken.",
				"ingredients", List.of(
						Map.of("name", "Mehl", "amount", 250, "unit", "g"),
						Map.of("name", "Milch", "amount", 0.5, "unit", "l"),
						Map.of("name", "Eier", "amount", 3),
						Map.of("name", "Salz"),
						Map.of("name", "Zucker", "amount", 1.5, "amountMax", 2, "unit", "EL"),
						// keine echte Spanne: Obergrenze fällt weg
						Map.of("name", "Butter", "amount", 20, "amountMax", 10, "unit", "g"))));
		long recipeId = id(recipe);
		assertThat(recipe).containsEntry("createdBy", "tester");
		assertThat((List<Map<String, Object>>) recipe.get("ingredients")).hasSize(6)
				.extracting(i -> i.get("amountMax")).containsExactly(null, null, null, null, 2.0, null);

		long listId = id(post(token, "/api/lists", Map.of("name", "Einkauf")));

		// Für 3 statt 2 Portionen: Mengen × 1,5
		Map<String, Object> list = post(token, "/api/lists/" + listId + "/recipes",
				Map.of("recipeId", recipeId, "servings", 3));
		assertThat(items(list)).extracting(i -> i.get("name") + "|" + i.get("quantity"))
				.containsExactly("Mehl|375 g", "Milch|0,75 l", "Eier|4,5", "Salz|null", "Zucker|2,25–3 EL", "Butter|30 g");
		assertThat(items(list)).allSatisfy(i -> assertThat(i).containsEntry("fromRecipe", "Pfannkuchen"));

		// Nur ausgewählte Zutaten (Mehl und Eier), Positionen außerhalb des Rezepts werden ignoriert
		long otherListId = id(post(token, "/api/lists", Map.of("name", "Nur einzelne")));
		Map<String, Object> partial = post(token, "/api/lists/" + otherListId + "/recipes",
				Map.of("recipeId", recipeId, "ingredients", List.of(0, 2, 99)));
		assertThat(items(partial)).extracting(i -> i.get("name") + "|" + i.get("quantity"))
				.containsExactly("Mehl|250 g", "Eier|3");

		// Rezept ändern
		Map<String, Object> updated = client.put().uri("/api/recipes/{id}", recipeId)
				.header(HttpHeaders.AUTHORIZATION, bearer(token))
				.contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("name", "Pfannkuchen (süß)", "servings", 4,
						"ingredients", List.of(Map.of("name", "Zucker", "amount", 2, "unit", "EL"))))
				.retrieve().body(MAP);
		assertThat(updated).containsEntry("name", "Pfannkuchen (süß)").containsEntry("instructions", null);
		assertThat((List<?>) updated.get("ingredients")).hasSize(1);

		List<Map<String, Object>> recipes = get(token, "/api/recipes", LIST);
		assertThat(recipes).singleElement().satisfies(r -> assertThat(r).containsEntry("ingredientCount", 1));
	}

	@Test
	void invalidRecipeIsRejected() {
		String token = login("tester", "test-passwort");
		assertThatThrownBy(() -> post(token, "/api/recipes", Map.of("name", " ")))
				.isInstanceOfSatisfying(HttpClientErrorException.class,
						e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST));
	}

	@Test
	void liveEventsReachOtherClients() throws Exception {
		String timo = login("tester", "test-passwort");
		String anna = login("anna", "anna-passwort");

		// Anna hat die App offen ...
		BlockingQueue<String> lines = new LinkedBlockingQueue<>();
		HttpClient http = HttpClient.newHttpClient();
		HttpRequest request = HttpRequest.newBuilder(
				URI.create("http://localhost:" + port + "/api/events?access_token=" + anna)).build();
		CompletableFuture<HttpResponse<Stream<String>>> response = http.sendAsync(request,
				HttpResponse.BodyHandlers.ofLines());
		HttpResponse<Stream<String>> stream = response.get(10, TimeUnit.SECONDS);
		assertThat(stream.statusCode()).isEqualTo(200);
		Thread reader = Thread.ofVirtual().start(() -> {
			try {
				stream.body().forEach(lines::add);
			} catch (RuntimeException e) {
				// Stream wird am Testende abgebrochen
			}
		});

		try {
			assertThat(waitFor(lines, "event:hello")).isNotNull();

			// ... und Timo legt eine Liste an.
			long listId = id(post(timo, "/api/lists", Map.of("name", "Live")));

			String data = waitFor(lines, "\"topic\":\"list\"");
			assertThat(data).contains("\"id\":" + listId).contains("\"by\":\"tester\"");
		} finally {
			reader.interrupt();
			response.cancel(true);
			http.shutdownNow();
		}
	}

	@Test
	void liveEventsRequireLogin() {
		assertThatThrownBy(() -> client.get().uri("/api/events").retrieve().toBodilessEntity())
				.isInstanceOfSatisfying(HttpClientErrorException.class,
						e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.UNAUTHORIZED));
	}

	// ---------- Hilfen ----------

	private static String waitFor(BlockingQueue<String> lines, String needle) throws InterruptedException {
		long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
		while (System.nanoTime() < deadline) {
			String line = lines.poll(200, TimeUnit.MILLISECONDS);
			if (line != null && line.replace(" ", "").contains(needle.replace(" ", ""))) {
				return line;
			}
		}
		throw new AssertionError("Keine Zeile mit " + needle + " empfangen");
	}

	private String login(String user, String password) {
		Map<String, Object> response = client.post().uri("/api/auth/login")
				.contentType(MediaType.APPLICATION_JSON)
				.body(Map.of("username", user, "password", password))
				.retrieve().body(MAP);
		return (String) response.get("token");
	}

	private Map<String, Object> post(String token, String uri, Object body) {
		var spec = client.post().uri(uri).header(HttpHeaders.AUTHORIZATION, bearer(token));
		if (body != null) {
			spec = spec.contentType(MediaType.APPLICATION_JSON).body(body);
		}
		return spec.retrieve().body(MAP);
	}

	private <T> T get(String token, String uri, ParameterizedTypeReference<T> type) {
		return client.get().uri(uri).header(HttpHeaders.AUTHORIZATION, bearer(token)).retrieve().body(type);
	}

	@SuppressWarnings("unchecked")
	private static List<Map<String, Object>> items(Map<String, Object> list) {
		return (List<Map<String, Object>>) list.get("items");
	}

	private static long id(Map<String, Object> entity) {
		return ((Number) entity.get("id")).longValue();
	}

	private static String bearer(String token) {
		return "Bearer " + token;
	}
}
