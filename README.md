# casastay

HotelsCasa search: hotels, homes, activities, rental cars and availability across 77 countries. casastay is a local forwarding client for the hosted MCP service at mcp.hotelscasa.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back.

## The tools

- **`search_hotels`** — Search hotels on HotelsCasa: hotels, apartments, guest houses and holiday homes that can actually be booked, in 77 countries — Europe, Turkey, Russia and Ukraine, the Caucasus, Central Asia, and the whole of Latin America including Mexico, Central America and the Caribbean.
- **`get_hotel`** — Full details of one hotel from search_hotels by its hotel_key: address, description, amenities, photos, check-in/check-out times, places nearby, a summary of guest opinions and the page url. Required: `hotel_key`.
- **`search_activities`** — Search tickets, tours and attractions (museums, monuments, day trips) sold on HotelsCasa with our partner Tiqets.
- **`get_activity`** — Details of one activity by activity_key: description, what is included, duration, cancellation, next available dates with prices, photos and the page url. Required: `activity_key`.
- **`find_flights`** — Link to search and book flights on HotelsCasa.
- **`book_ground_transport`** — Ground transport on HotelsCasa, with the right link to start: "taxi" — order a taxi or transfer (pre-filled with origin, destination, passengers, luggage and time when given); the fare is set by the taxi company and shown before ordering. Required: `service`.
- **`partner_with_hotelscasa`** — For businesses and professionals who want to WORK with HotelsCasa (not for travellers).
- **`search_properties`** — Search the holiday homes, villas, rural houses and small hotels that private owners list directly on HotelsCasa (hotelscasa.com) — the host-listed inventory, separate from the world hotel catalogue of search_hotels.
- **`get_property`** — Full details for one property by property_key (from search results): description, amenities, photos, house rules, cancellation, recent reviews (no names), and — when dates are given — a price_breakdown (INSTANT) or an availability_note (ON_REQUEST). Required: `property_key`.
- **`check_availability`** — Check availability and price for up to 10 properties on given dates. Required: `items`.
- **`search_vehicles`** — Search RENTAL CARS on HotelsCasa by city, country or geographic radius, with pickup/return dates, seats, transmission, class and price.
- **`get_vehicle`** — Full details of ONE rental car: photos, specs, rental conditions (deposit, km limit, fuel policy, minimum age, licence years, pets, cancellation) and busy_ranges — the dates already taken over the next six months. Required: `vehicle_id`.
- **`check_vehicle_availability`** — Check availability and total price of up to 10 cars for given pickup/return dates. Required: `vehicle_ids`, `pickup_date`, `return_date`.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/casastay mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "casastay": {
      "command": "npx",
      "args": ["-y", "@reneturcios/casastay", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/casastay
docker run --rm ghcr.io/cloudcorprecords/casastay search_hotels '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
casastay search_hotels '{}'
casastay get_hotel '{"hotel_key":"test hotel key"}'
casastay --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `UPSTREAM_BASE_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://mcp.hotelscasa.com/mcp`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so casastay sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `casastay error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The kept captured surface is 13 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.
