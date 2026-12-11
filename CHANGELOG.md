# Changelog

## 0.1.0 (2026-12-10)

- First release: a forwarding client for the hosted com.hotelscasa/hotelscasa-mcp MCP server (v2.0.0). All captured tools are answered locally for tools/list, and every tools/call is forwarded upstream over a streamable-HTTP JSON-RPC session (initialize, notifications/initialized, tools/call, honouring the Mcp-Session-Id header when the upstream issues one).
- Tools: `search_hotels`, `get_hotel`, `search_activities`, `get_activity`, `find_flights`, `book_ground_transport`, `partner_with_hotelscasa`, `search_properties`, `get_property`, `check_availability`, `search_vehicles`, `get_vehicle`, `check_vehicle_availability` — the kept captured surface, 13 tools.
- Upstream results pass through verbatim, including the isError flag; upstream failures surface as `casastay error:` text results.
- One bin serves the CLI (one subcommand per tool, plus `--version`) and the stdio MCP server (`mcp` subcommand). The registry record declares no headers on the remote, so no auth header is ever sent.
