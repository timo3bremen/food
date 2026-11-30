package com.food.live;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
public class EventController {

	private final LiveEvents liveEvents;

	public EventController(LiveEvents liveEvents) {
		this.liveEvents = liveEvents;
	}

	/** Live-Stream für den Browser (EventSource). Login per ?access_token=, weil EventSource keine Header kann. */
	@GetMapping(path = "/api/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
	public ResponseEntity<SseEmitter> events() {
		return ResponseEntity.ok()
				.cacheControl(CacheControl.noCache())
				// nginx soll den Stream nicht puffern, sonst kommen Events verzögert an.
				.header("X-Accel-Buffering", "no")
				.body(liveEvents.subscribe());
	}
}
