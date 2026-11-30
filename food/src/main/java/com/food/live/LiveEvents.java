package com.food.live;

import java.io.IOException;
import java.time.Duration;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter.SseEventBuilder;

/**
 * Live-Updates per Server-Sent Events: Jeder geöffnete Browser hält eine Verbindung zu
 * /api/events. Nach jeder gespeicherten Änderung (nach dem Commit) geht ein {@link ChangeEvent}
 * an alle Verbindungen.
 */
@Component
public class LiveEvents {

	private static final Logger log = LoggerFactory.getLogger(LiveEvents.class);

	/** Danach baut der Browser die Verbindung von selbst neu auf. */
	private static final Duration TIMEOUT = Duration.ofMinutes(30);

	private final Set<SseEmitter> emitters = ConcurrentHashMap.newKeySet();

	public SseEmitter subscribe() {
		SseEmitter emitter = new SseEmitter(TIMEOUT.toMillis());
		emitters.add(emitter);
		emitter.onCompletion(() -> emitters.remove(emitter));
		emitter.onTimeout(emitter::complete);
		emitter.onError(e -> emitters.remove(emitter));
		// Sofort etwas senden: So weiß der Browser, dass die Verbindung steht.
		send(emitter, () -> SseEmitter.event().name("hello").data("ok"));
		return emitter;
	}

	@TransactionalEventListener(fallbackExecution = true)
	public void onChange(ChangeEvent event) {
		broadcast(() -> SseEmitter.event().name("change").data(event, MediaType.APPLICATION_JSON));
	}

	/** Hält die Verbindung durch Proxys (nginx) offen und räumt abgerissene Verbindungen auf. */
	@Scheduled(fixedRate = 25_000)
	public void heartbeat() {
		broadcast(() -> SseEmitter.event().comment("ping"));
	}

	/**
	 * Beim Herunterfahren alle Streams beenden. Sonst wartet der Graceful Shutdown auf die
	 * offenen Verbindungen, bis sein Timeout abläuft. Die Browser verbinden sich danach neu.
	 */
	@EventListener(ContextClosedEvent.class)
	public void closeAll() {
		for (SseEmitter emitter : emitters) {
			emitters.remove(emitter);
			emitter.complete();
		}
	}

	private void broadcast(Supplier<SseEventBuilder> event) {
		for (SseEmitter emitter : emitters) {
			send(emitter, event);
		}
	}

	private void send(SseEmitter emitter, Supplier<SseEventBuilder> event) {
		try {
			emitter.send(event.get());
		} catch (IOException | IllegalStateException e) {
			// Browser weg (Tab zu, Handy im Standby): Verbindung verwerfen.
			log.debug("Live-Verbindung geschlossen: {}", e.getMessage());
			emitters.remove(emitter);
			emitter.completeWithError(e);
		}
	}
}
