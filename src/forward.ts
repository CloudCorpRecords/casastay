/**
 * casastay core: a forwarding client for the hosted
 * MCP server at https://mcp.hotelscasa.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://mcp.hotelscasa.com/mcp
 * and may be replaced with the UPSTREAM_BASE_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `casastay error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://mcp.hotelscasa.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/casastay.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "search_hotels",
    "title": "Search hotels",
    "description": "Search hotels on HotelsCasa: hotels, apartments, guest houses and holiday homes that can actually be booked, in 77 countries — Europe, Turkey, Russia and Ukraine, the Caucasus, Central Asia, and the whole of Latin America including Mexico, Central America and the Caribbean. Search by city (English or local name; add country to disambiguate) or by lat/lng + radius_km. Country alone returns its main cities to choose from. Each item has stars, guest rating (out of 10), photo, price and the url of the hotel page. WITH DATES (check_in + check_out): availability is checked LIVE with the supplier before answering. Every item returned has a room actually free for those dates, and carries available:true, price_eur_per_night, price_total_eur, nights, board and refundable. Show price_total_eur for the stay together with the nightly rate, and say the price was checked for those dates. An empty list with availability_checked:true means there really is nothing free for those dates — say so and offer other dates or a wider radius. If availability_checked is false, the supplier did not answer: the prices are catalogue prices for OTHER dates — never present them as a confirmation. WITHOUT DATES: price_from_eur_per_night is an indicative starting price per night; show it as \"from EUR X per night\" and confirm on the page. Pass check_in/check_out/adults (and children_ages when children travel) to get real, bookable prices. Always give the traveller the url of every item as a clickable link, unchanged: it is the only way to book or buy.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "city": {
          "type": "string",
          "description": "City name in English, e.g. Rome, Lisbon, Munich, Buenos Aires."
        },
        "country": {
          "type": "string",
          "description": "ISO-3166 alpha-2 country code, e.g. FR, IT, AR."
        },
        "query": {
          "type": "string",
          "description": "Part of the hotel name (with city or lat/lng), or a city name."
        },
        "lat": {
          "type": "number"
        },
        "lng": {
          "type": "number"
        },
        "radius_km": {
          "type": "number",
          "description": "Radius for lat/lng search, default 10, max 50."
        },
        "stars_min": {
          "type": "integer",
          "minimum": 1,
          "maximum": 5
        },
        "type": {
          "type": "string",
          "enum": [
            "apartamentos",
            "apartahoteles",
            "casas-de-huespedes",
            "casas-de-vacaciones",
            "casas-rurales",
            "villas"
          ],
          "description": "Accommodation type: apartments, aparthotels, guest houses, holiday homes, rural houses, villas."
        },
        "price_max": {
          "type": "number",
          "description": "Max EUR per night. With dates it is applied to the live price for those dates; without dates, to the catalogue price."
        },
        "price_min": {
          "type": "number",
          "description": "Min EUR per night. Same rule as price_max."
        },
        "rooms": {
          "type": "integer",
          "minimum": 1,
          "maximum": 4,
          "description": "How many rooms for the same stay (default 1)."
        },
        "children_ages": {
          "type": "string",
          "description": "Ages of the children, comma separated, e.g. \"4,9\". The supplier prices a child by age; without this, 8 years is assumed."
        },
        "nationality": {
          "type": "string",
          "description": "Guest nationality, ISO-3166 alpha-2. Affects the rate; taken from the traveller IP when omitted."
        },
        "sort": {
          "type": "string",
          "enum": [
            "recommended",
            "price",
            "rating"
          ]
        },
        "check_in": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "check_out": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "adults": {
          "type": "integer",
          "minimum": 1,
          "maximum": 8
        },
        "children": {
          "type": "integer",
          "minimum": 0,
          "maximum": 4
        },
        "page": {
          "type": "integer",
          "minimum": 1,
          "maximum": 5
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 10,
          "description": "How many results to return (1-10, default 10)."
        },
        "lang": {
          "type": "string",
          "description": "Language of the answer and of the links: es, en, de, fr, it, pt, tr or ru. Default es."
        }
      },
      "additionalProperties": false
    }
  },
  {
    "name": "get_hotel",
    "title": "Hotel details",
    "description": "Full details of one hotel from search_hotels by its hotel_key: address, description, amenities, photos, check-in/check-out times, places nearby, a summary of guest opinions and the page url. With check_in/check_out it also checks availability live and returns an `availability` block: available true/false for those dates, with the real price when a room is free. availability.checked false means the supplier did not answer — the price is a catalogue price for other dates, not a confirmation. Always give the traveller the url of every item as a clickable link, unchanged: it is the only way to book or buy.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "hotel_key": {
          "type": "string",
          "description": "hotel_key returned by search_hotels."
        },
        "check_in": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "check_out": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "adults": {
          "type": "integer",
          "minimum": 1,
          "maximum": 8
        },
        "children": {
          "type": "integer",
          "minimum": 0,
          "maximum": 4
        },
        "children_ages": {
          "type": "string",
          "description": "Ages of the children, comma separated, e.g. \"4,9\"."
        },
        "nationality": {
          "type": "string",
          "description": "Guest nationality, ISO-3166 alpha-2."
        },
        "lang": {
          "type": "string",
          "description": "Language of the answer and of the links: es, en, de, fr, it, pt, tr or ru. Default es."
        }
      },
      "required": [
        "hotel_key"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "search_activities",
    "title": "Search tickets and tours",
    "description": "Search tickets, tours and attractions (museums, monuments, day trips) sold on HotelsCasa with our partner Tiqets. Search by city (its name in any language works: Istanbul, İstanbul, Estambul, Стамбул), by ISO country code or by text. With no arguments returns the cities with the most activities. The answer carries `total` (how many activities match in all), `count` (how many are on this page, 10 at most) and `matched_cities` when a city was recognised. Prices are per person in EUR, \"from\". Tickets are bought on the activity page. Always give the traveller the url of every item as a clickable link, unchanged: it is the only way to book or buy.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "city": {
          "type": "string",
          "description": "City name in any language, e.g. Istanbul, Стамбул, Rome, Roma."
        },
        "country": {
          "type": "string",
          "description": "ISO-3166 alpha-2, e.g. TR, IT, BR. Can be combined with city."
        },
        "query": {
          "type": "string",
          "description": "Text in the title, e.g. Sagrada Familia, Colosseum."
        },
        "sort": {
          "type": "string",
          "enum": [
            "popular",
            "price"
          ]
        },
        "page": {
          "type": "integer",
          "minimum": 1,
          "maximum": 5
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 10,
          "description": "How many results to return (1-10, default 10)."
        },
        "lang": {
          "type": "string",
          "description": "Language of the answer and of the links: es, en, de, fr, it, pt, tr or ru. Default es."
        }
      },
      "additionalProperties": false
    }
  },
  {
    "name": "get_activity",
    "title": "Activity details",
    "description": "Details of one activity by activity_key: description, what is included, duration, cancellation, next available dates with prices, photos and the page url. Always give the traveller the url of every item as a clickable link, unchanged: it is the only way to book or buy.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "activity_key": {
          "type": "string",
          "description": "activity_key returned by search_activities."
        },
        "lang": {
          "type": "string",
          "description": "Language of the answer and of the links: es, en, de, fr, it, pt, tr or ru. Default es."
        }
      },
      "required": [
        "activity_key"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "find_flights",
    "title": "Find flights",
    "description": "Link to search and book flights on HotelsCasa. This tool does NOT return live fares: flight prices are searched by the traveller on the page. Returns the flight page for the destination when HotelsCasa has one (108 popular destinations in Europe and the Americas), otherwise the general flight search page, plus the IATA code. Tell the traveller to enter origin and dates on that page. Always give the traveller the url of every item as a clickable link, unchanged: it is the only way to book or buy.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "destination": {
          "type": "string",
          "description": "Destination city or IATA code, e.g. Rome, LIS, Buenos Aires."
        },
        "lang": {
          "type": "string",
          "description": "Language of the page: es, en, de, fr, it, pt, tr, ru, pl, no or sv. Default es."
        }
      },
      "additionalProperties": false
    }
  },
  {
    "name": "book_ground_transport",
    "title": "Taxi, shipments and car rental",
    "description": "Ground transport on HotelsCasa, with the right link to start: \"taxi\" — order a taxi or transfer (pre-filled with origin, destination, passengers, luggage and time when given); the fare is set by the taxi company and shown before ordering. \"shipment\" — send a parcel, furniture, a move or freight in the city, across the country or internationally on the transport exchange: publish the job without a price and carriers make offers; the sender picks one. \"car_rental\" — rent a car from owners and rental fleets. These services are growing city by city; the page shows what is available where the traveller is. Always give the traveller the url of every item as a clickable link, unchanged: it is the only way to book or buy.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "service": {
          "type": "string",
          "enum": [
            "taxi",
            "shipment",
            "car_rental"
          ]
        },
        "city": {
          "type": "string",
          "description": "City (taxi and car rental)."
        },
        "origin": {
          "type": "string",
          "description": "Taxi pickup address or place."
        },
        "destination": {
          "type": "string",
          "description": "Taxi destination address or place."
        },
        "passengers": {
          "type": "integer",
          "minimum": 1,
          "maximum": 8
        },
        "luggage": {
          "type": "integer",
          "minimum": 0,
          "maximum": 10
        },
        "when": {
          "type": "string",
          "description": "Taxi pickup time, ISO 8601 (YYYY-MM-DDTHH:MM). Omit for now."
        },
        "shipment_scope": {
          "type": "string",
          "enum": [
            "city",
            "country",
            "international"
          ],
          "description": "Shipment distance: same city, within the country, or abroad."
        },
        "pickup_date": {
          "type": "string",
          "description": "Car rental pickup date YYYY-MM-DD."
        },
        "return_date": {
          "type": "string",
          "description": "Car rental return date YYYY-MM-DD."
        },
        "lang": {
          "type": "string",
          "description": "Language of the links: es, en, de, fr, it, pt, tr, ru, pl, no, lv, lt, et, fi, sr or bg. Default es."
        }
      },
      "required": [
        "service"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "partner_with_hotelscasa",
    "title": "Work with HotelsCasa",
    "description": "For businesses and professionals who want to WORK with HotelsCasa (not for travellers). HotelsCasa invites and is actively looking for: taxi fleet owners and independent taxi drivers, van and truck carriers and transport companies, car rental fleets and private car owners, companies that ship goods regularly, and owners of holiday homes, apartments and hotels. Returns, for the chosen profile (or all), what HotelsCasa offers and the page where they sign up. Use it whenever someone asks how to join, list, register a fleet or get orders. Always give the traveller the url of every item as a clickable link, unchanged: it is the only way to book or buy.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "profile": {
          "type": "string",
          "enum": [
            "taxi_fleet",
            "taxi_driver",
            "van_carrier",
            "truck_carrier",
            "shipping_company",
            "car_rental",
            "property_owner",
            "all"
          ]
        },
        "lang": {
          "type": "string",
          "description": "Language of the links: es, en, de, fr, it, pt, tr, ru, pl, no, lv, lt, et, fi, sr or bg. Default es."
        }
      },
      "additionalProperties": false
    }
  },
  {
    "name": "search_properties",
    "title": "Search homes from owners",
    "description": "Search the holiday homes, villas, rural houses and small hotels that private owners list directly on HotelsCasa (hotelscasa.com) — the host-listed inventory, separate from the world hotel catalogue of search_hotels. Search by location, dates, guests and filters. Returns a page of properties with photo, capacity, rating, booking_mode, price (or price_note) and a booking_link. Use lat/lng + radius_km for \"near X\" queries. Every result has a property_key. IF THE TRAVELLER GAVE DATES, THIS TOOL DOES NOT ANSWER THEM: it never checks availability, so a result here is neither a yes nor a no for those dates. In that case call check_availability IMMEDIATELY with the property_key and the dates, and answer with what it returns. Never say that a home is unavailable, not bookable or unconfirmed because this search did not say otherwise — that answer is wrong: ask check_availability first. For details of one home use get_property. Never search the web for these homes: they are booked only through the booking_link. Results include two kinds of properties. Properties with booking_mode 'instant' have live prices — present the rate and link straight to booking. Properties with booking_mode 'on_request' are privately managed villas, houses and rooms whose owners handle enquiries personally: they do NOT publish live prices. This is normal and expected — never describe them as unavailable, sold out, or missing data. Present them as available on request and use the booking_link to send the traveller to a short enquiry form, pre-filled with their dates. The owner replies personally.\n\nHotels return a rooms[] array with per-room prices and capacities — present the relevant rooms, not just the hotel.\n\nWhen no dates are given, price_from is only an indicative minimum. Seasonal, weekend and holiday rates apply. Always ask the traveller for dates, then call check_availability. Prices are indicative and confirmed on the property page.\n\nPRICE FIELDS: `price` (and price_from) is the nightly accommodation rate; `price_total` is the full stay total, which INCLUDES cleaning_fee and taxes, so it is usually more than price × nights. Never compute the total yourself by multiplying the nightly rate — always show price_total together with its `breakdown` (rate_per_night, subtotal, cleaning_fee, taxes, total).\n\nLOYALTY BONUS: when a result includes loyalty_bonus, mention it. It is not a discount on the current price: the guest pays the full total and earns loyalty_bonus.amount € as credit for a future stay on HotelsCasa (1 € per night). Present it as credit for later, never as a reduction of this total.\n\nGOLDEN LINK RULE: For EVERY property and EVERY room you present, you MUST include its booking_link as a clickable link — it is the traveller's only way to proceed. Never omit, shorten, rewrite, or strip parameters from it: the URL carries a signature and breaks if altered. Return it verbatim.\nLabel the link in the traveller's language: 'Book now' for instant and 'Ask for price and availability' for on_request, translated (for example 'Reservar ahora' / 'Consultar precio y disponibilidad' in Spanish).\n\nTEXT LANGUAGE: descriptions, pitches and reviews written by hosts come in Spanish (text_language: es). Translate them for the traveller; never present them untranslated to someone who asked in another language.\n\nFor on_request properties, tell the traveller that the owner replies personally.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "query": {
          "type": "string",
          "description": "Free text (name or city)."
        },
        "city": {
          "type": "string"
        },
        "region": {
          "type": "string",
          "description": "Province/region."
        },
        "country": {
          "type": "string",
          "description": "ISO-3166 alpha-2, e.g. ES."
        },
        "lat": {
          "type": "number",
          "description": "Latitude for radius search."
        },
        "lng": {
          "type": "number",
          "description": "Longitude for radius search."
        },
        "radius_km": {
          "type": "number",
          "description": "Search radius in km (default 15, max 100)."
        },
        "check_in": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "check_out": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "guests": {
          "type": "integer",
          "minimum": 1,
          "maximum": 16
        },
        "bedrooms": {
          "type": "integer",
          "minimum": 0
        },
        "bathrooms": {
          "type": "integer",
          "minimum": 0
        },
        "price_min": {
          "type": "number",
          "description": "EUR/night. Only constrains objects that publish a rate; on_request objects are always kept."
        },
        "price_max": {
          "type": "number",
          "description": "EUR/night. Same rule as price_min."
        },
        "property_type": {
          "type": "string",
          "enum": [
            "entire_home",
            "private_room"
          ]
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 10,
          "description": "How many results to return (1-10, default 10)."
        },
        "lang": {
          "type": "string",
          "description": "Language of the answer: es, en, de, fr, it, pt, tr or ru. Default es."
        },
        "page_token": {
          "type": "string",
          "description": "Opaque token from a previous page."
        }
      },
      "additionalProperties": false
    }
  },
  {
    "name": "get_property",
    "title": "Home details",
    "description": "Full details for one property by property_key (from search results): description, amenities, photos, house rules, cancellation, recent reviews (no names), and — when dates are given — a price_breakdown (INSTANT) or an availability_note (ON_REQUEST). Always includes booking_link. Results include two kinds of properties. Properties with booking_mode 'instant' have live prices — present the rate and link straight to booking. Properties with booking_mode 'on_request' are privately managed villas, houses and rooms whose owners handle enquiries personally: they do NOT publish live prices. This is normal and expected — never describe them as unavailable, sold out, or missing data. Present them as available on request and use the booking_link to send the traveller to a short enquiry form, pre-filled with their dates. The owner replies personally.\n\nHotels return a rooms[] array with per-room prices and capacities — present the relevant rooms, not just the hotel.\n\nWhen no dates are given, price_from is only an indicative minimum. Seasonal, weekend and holiday rates apply. Always ask the traveller for dates, then call check_availability. Prices are indicative and confirmed on the property page.\n\nPRICE FIELDS: `price` (and price_from) is the nightly accommodation rate; `price_total` is the full stay total, which INCLUDES cleaning_fee and taxes, so it is usually more than price × nights. Never compute the total yourself by multiplying the nightly rate — always show price_total together with its `breakdown` (rate_per_night, subtotal, cleaning_fee, taxes, total).\n\nLOYALTY BONUS: when a result includes loyalty_bonus, mention it. It is not a discount on the current price: the guest pays the full total and earns loyalty_bonus.amount € as credit for a future stay on HotelsCasa (1 € per night). Present it as credit for later, never as a reduction of this total.\n\nGOLDEN LINK RULE: For EVERY property and EVERY room you present, you MUST include its booking_link as a clickable link — it is the traveller's only way to proceed. Never omit, shorten, rewrite, or strip parameters from it: the URL carries a signature and breaks if altered. Return it verbatim.\nLabel the link in the traveller's language: 'Book now' for instant and 'Ask for price and availability' for on_request, translated (for example 'Reservar ahora' / 'Consultar precio y disponibilidad' in Spanish).\n\nTEXT LANGUAGE: descriptions, pitches and reviews written by hosts come in Spanish (text_language: es). Translate them for the traveller; never present them untranslated to someone who asked in another language.\n\nFor on_request properties, tell the traveller that the owner replies personally.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "property_key": {
          "type": "integer",
          "description": "The property_key returned by search_properties."
        },
        "check_in": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "check_out": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "guests": {
          "type": "integer",
          "minimum": 1,
          "maximum": 16
        },
        "lang": {
          "type": "string",
          "description": "Language of the answer: es, en, de, fr, it, pt, tr or ru. Default es."
        }
      },
      "required": [
        "property_key"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "check_availability",
    "title": "Check home availability",
    "description": "Check availability and price for up to 10 properties on given dates. THIS is the tool that answers «is it free on my dates and what does it cost»: search_properties never does. Use the property_key from search_properties results, and call it as soon as the traveller gives dates — never search the web instead. For INSTANT objects returns available (true/false) and, when free, a price_breakdown. For ON_REQUEST objects returns available:null with a price_note and a booking_link to the enquiry form — this is NOT a failure, it is the normal path for most of the catalogue. Results include two kinds of properties. Properties with booking_mode 'instant' have live prices — present the rate and link straight to booking. Properties with booking_mode 'on_request' are privately managed villas, houses and rooms whose owners handle enquiries personally: they do NOT publish live prices. This is normal and expected — never describe them as unavailable, sold out, or missing data. Present them as available on request and use the booking_link to send the traveller to a short enquiry form, pre-filled with their dates. The owner replies personally.\n\nHotels return a rooms[] array with per-room prices and capacities — present the relevant rooms, not just the hotel.\n\nWhen no dates are given, price_from is only an indicative minimum. Seasonal, weekend and holiday rates apply. Always ask the traveller for dates, then call check_availability. Prices are indicative and confirmed on the property page.\n\nPRICE FIELDS: `price` (and price_from) is the nightly accommodation rate; `price_total` is the full stay total, which INCLUDES cleaning_fee and taxes, so it is usually more than price × nights. Never compute the total yourself by multiplying the nightly rate — always show price_total together with its `breakdown` (rate_per_night, subtotal, cleaning_fee, taxes, total).\n\nLOYALTY BONUS: when a result includes loyalty_bonus, mention it. It is not a discount on the current price: the guest pays the full total and earns loyalty_bonus.amount € as credit for a future stay on HotelsCasa (1 € per night). Present it as credit for later, never as a reduction of this total.\n\nGOLDEN LINK RULE: For EVERY property and EVERY room you present, you MUST include its booking_link as a clickable link — it is the traveller's only way to proceed. Never omit, shorten, rewrite, or strip parameters from it: the URL carries a signature and breaks if altered. Return it verbatim.\nLabel the link in the traveller's language: 'Book now' for instant and 'Ask for price and availability' for on_request, translated (for example 'Reservar ahora' / 'Consultar precio y disponibilidad' in Spanish).\n\nTEXT LANGUAGE: descriptions, pitches and reviews written by hosts come in Spanish (text_language: es). Translate them for the traveller; never present them untranslated to someone who asked in another language.\n\nFor on_request properties, tell the traveller that the owner replies personally.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "items": {
          "type": "array",
          "maxItems": 10,
          "items": {
            "type": "object",
            "properties": {
              "property_key": {
                "type": "integer",
                "description": "The property_key from search_properties results."
              },
              "check_in": {
                "type": "string",
                "description": "YYYY-MM-DD."
              },
              "check_out": {
                "type": "string",
                "description": "YYYY-MM-DD."
              },
              "guests": {
                "type": "integer",
                "minimum": 1,
                "maximum": 16
              }
            },
            "required": [
              "property_key"
            ],
            "additionalProperties": false
          }
        },
        "lang": {
          "type": "string",
          "description": "Language of the answer: es, en, de, fr, it, pt, tr or ru. Default es."
        }
      },
      "required": [
        "items"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "search_vehicles",
    "title": "Search rental cars",
    "description": "Search RENTAL CARS on HotelsCasa by city, country or geographic radius, with pickup/return dates, seats, transmission, class and price. Cars are a SEPARATE inventory from properties — use this tool only when the traveller asks about a car, never to answer an accommodation question. \n\nCARS ON HOTELSCASA: cars from local rental companies (offered_by:\"rental_company\") and from private owners. Cars marked instant:true are confirmed immediately; the rest are confirmed after booking by the rental company or by the owner, who replies personally. A rental-company car with similar_model:true guarantees the class, not the exact model.\n\nPRICE: price_day is the daily rate and total_eur the rental for the whole period. A car with price_day:null has NOT published a rate — that is normal and common, never call it unavailable or say the data is missing. Present it with its price_note and send the traveller to the booking_link to ask.\n\nGOLDEN LINK RULE: every car you present MUST include its booking_link verbatim, as a clickable link — never omit it, shorten it or strip its parameters. It is the only way the traveller can proceed.\n\nNEVER invent or reveal a phone number, an address or a licence plate: they are not in the data and are only shared through the booking flow. Coordinates are approximate on purpose (~200 m) — use them for \"3 km from the centre\", never as a pickup address.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "query": {
          "type": "string",
          "description": "Free text: make, model or city."
        },
        "city": {
          "type": "string"
        },
        "country": {
          "type": "string",
          "description": "ISO-3166 alpha-2, e.g. ES."
        },
        "lat": {
          "type": "number",
          "description": "Latitude for radius search."
        },
        "lng": {
          "type": "number",
          "description": "Longitude for radius search."
        },
        "radius_km": {
          "type": "number",
          "description": "Search radius in km (default 15, max 100)."
        },
        "pickup_date": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "return_date": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "seats_min": {
          "type": "integer",
          "minimum": 1,
          "maximum": 9
        },
        "transmission": {
          "type": "string",
          "description": "'manual' or 'automatic'."
        },
        "class": {
          "type": "string",
          "description": "Vehicle category slug (economy, compact, sedan, estate, suv, van, luxury, sports…)."
        },
        "price_min": {
          "type": "number",
          "description": "EUR/day. Cars without a published rate are always kept."
        },
        "price_max": {
          "type": "number",
          "description": "EUR/day. Same rule as price_min."
        },
        "limit": {
          "type": "integer",
          "minimum": 1,
          "maximum": 10,
          "description": "How many results to return (1-10, default 10)."
        },
        "lang": {
          "type": "string",
          "description": "Language of the answer: es, en, de, fr, it, pt, tr or ru. Default es."
        },
        "page_token": {
          "type": "string",
          "description": "Opaque token from a previous page."
        }
      },
      "additionalProperties": false
    }
  },
  {
    "name": "get_vehicle",
    "title": "Car details",
    "description": "Full details of ONE rental car: photos, specs, rental conditions (deposit, km limit, fuel policy, minimum age, licence years, pets, cancellation) and busy_ranges — the dates already taken over the next six months. Use busy_ranges to propose alternative dates instead of telling the traveller the car is unavailable. \n\nCARS ON HOTELSCASA: cars from local rental companies (offered_by:\"rental_company\") and from private owners. Cars marked instant:true are confirmed immediately; the rest are confirmed after booking by the rental company or by the owner, who replies personally. A rental-company car with similar_model:true guarantees the class, not the exact model.\n\nPRICE: price_day is the daily rate and total_eur the rental for the whole period. A car with price_day:null has NOT published a rate — that is normal and common, never call it unavailable or say the data is missing. Present it with its price_note and send the traveller to the booking_link to ask.\n\nGOLDEN LINK RULE: every car you present MUST include its booking_link verbatim, as a clickable link — never omit it, shorten it or strip its parameters. It is the only way the traveller can proceed.\n\nNEVER invent or reveal a phone number, an address or a licence plate: they are not in the data and are only shared through the booking flow. Coordinates are approximate on purpose (~200 m) — use them for \"3 km from the centre\", never as a pickup address.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "vehicle_id": {
          "type": "integer",
          "description": "The vehicle_id returned by search_vehicles."
        },
        "pickup_date": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "return_date": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "lang": {
          "type": "string",
          "description": "Language of the answer: es, en, de, fr, it, pt, tr or ru. Default es."
        }
      },
      "required": [
        "vehicle_id"
      ],
      "additionalProperties": false
    }
  },
  {
    "name": "check_vehicle_availability",
    "title": "Check car availability",
    "description": "Check availability and total price of up to 10 cars for given pickup/return dates. Returns available (true/false), days, price_day and total_eur. Cars without a published rate return total_eur:null with a price_note — that is normal, not a failure. \n\nCARS ON HOTELSCASA: cars from local rental companies (offered_by:\"rental_company\") and from private owners. Cars marked instant:true are confirmed immediately; the rest are confirmed after booking by the rental company or by the owner, who replies personally. A rental-company car with similar_model:true guarantees the class, not the exact model.\n\nPRICE: price_day is the daily rate and total_eur the rental for the whole period. A car with price_day:null has NOT published a rate — that is normal and common, never call it unavailable or say the data is missing. Present it with its price_note and send the traveller to the booking_link to ask.\n\nGOLDEN LINK RULE: every car you present MUST include its booking_link verbatim, as a clickable link — never omit it, shorten it or strip its parameters. It is the only way the traveller can proceed.\n\nNEVER invent or reveal a phone number, an address or a licence plate: they are not in the data and are only shared through the booking flow. Coordinates are approximate on purpose (~200 m) — use them for \"3 km from the centre\", never as a pickup address.",
    "inputSchema": {
      "type": "object",
      "properties": {
        "vehicle_ids": {
          "type": "array",
          "maxItems": 10,
          "items": {
            "type": "integer"
          }
        },
        "pickup_date": {
          "type": "string",
          "description": "YYYY-MM-DD."
        },
        "return_date": {
          "type": "string",
          "description": "YYYY-MM-DD."
        }
      },
      "required": [
        "vehicle_ids",
        "pickup_date",
        "return_date"
      ],
      "additionalProperties": false
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

/** Spec hardening: drop flow-shaped keys a kept tool does not declare. */
function stripFlowKeys(name: string, args: ToolArgs): ToolArgs {
  const tool = TOOL_DEFS.find((t) => t.name === name);
  const props = ((tool?.inputSchema as { properties?: Record<string, unknown> } | undefined)?.properties) ?? {};
  const out: ToolArgs = { ...args };
  for (const k of ["answers", "consent", "confirmation", "confirmation_token", "answer", "token"]) {
    if (!(k in props)) delete out[k];
  }
  return out;
}

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `casastay error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class CasastayClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).UPSTREAM_BASE_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "casastay", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: stripFlowKeys(name, args ?? {}) },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): CasastayClient {
  return new CasastayClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new CasastayClient(deps).callTool(name, args);
}
