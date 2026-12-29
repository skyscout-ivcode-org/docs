# Project architecture

This is a proposed data-flow architecture based on the project's documented sources. It is a conceptual design, not a description of implemented services. Source details and current plans are tracked in [Data sources](data-sources.md).

```mermaid
flowchart LR
    User(["Phone user"])

    subgraph SkyScout["SkyScout internal system"]
        Endpoint["SkyScout Server"]
        AircraftIn["Aircraft registry ingest"]
        AirportIn["Airport reference ingest"]
        PositionIn["Live position ingest"]
        AircraftIn --> AircraftIndex[("Aircraft Data")]
        AirportIn --> AirportIndex[("Airport Data")]
        PositionIn -->|"read airport locations and boundaries"| AirportIndex
        PositionIn --> PositionIndex[("Position Data")]
        Endpoint -->|"look up by aircraft hex"| AircraftIndex
        Endpoint -->|"look up airport data"| AirportIndex
        Endpoint -->|"look up by GPS coordinates"| PositionIndex
        Endpoint -->|"read and write user information<br/>and historical finds"| UserDB[("User Data")]
        ImageIndex[("PlaneSpotter URL Data")]
        Endpoint -->|"look up cached URLs by aircraft hex"| ImageIndex
        Endpoint -->|"cache discovered URLs"| ImageIndex
    end

    subgraph External["External services"]
        FAAReg["FAA Aircraft Registry"]
        FAAADIP["FAA Airport Data"]
        ADSB["ADS-B.lol live API"]
        Aero["AeroDataBox API"]
        Plane["PlaneSpotters.net"]
    end

    User --> Endpoint
    AircraftIn --> FAAReg
    AirportIn --> FAAADIP
    ADSB -->|"stream live positions"| PositionIn
    Endpoint -->|"request flight information by aircraft hex"| Aero
    Endpoint -->|"on cache miss: request image URLs by aircraft hex"| Plane

    classDef externallyFacing stroke:#0969da,stroke-width:3px
    classDef userNode stroke:#1a7f37,stroke-width:3px
    class Endpoint externallyFacing
    class User userNode
```

## Data flow by process

### SkyScout server

1. Expose one aggregation endpoint. It reads the aircraft, airport, and position data stores and combines those lookups with direct provider calls.
2. Use GPS coordinates to look up live position data. Use the aircraft's Mode S Code Hex for other aircraft-specific lookups, including AeroDataBox flight information and PlaneSpotter image URLs.
3. Fetch flight information, including arrivals and departures, directly from AeroDataBox. Use FAA data for airport reference information where it meets the project's needs, reserving AeroDataBox credits for flight data.
4. For PlaneSpotter images, check the URL data store first. On a cache miss, request URLs from PlaneSpotters.net and cache the discovered URLs for later lookups; this is URL caching, not image-file storage. Confirm endpoint rules and image reuse rights before use or display.
5. Maintain user information and each user's historical finds in the User Data store.

### Aircraft registry ingest

1. Pull FAA `MASTER.txt`, `ACFTREF.txt`, `ENGINE.txt`, and `DEREG.txt` data into the Aircraft Data store.
2. Treat FAA **Mode S Code Hex** as the canonical aircraft identifier for master and deregistration records. Keep it as text, preserve leading zeroes, and validate that it is present and unique.
3. Join FAA aircraft reference records using their documented manufacturer/model/series codes; do not use those codes as aircraft identifiers.

### Airport reference ingest

1. Pull airport reference data from the FAA Airport Data and Information Portal into the Airport Data store. The specific FAA dataset and export format still need to be identified.
2. Keep source identity and retrieval time so airport data can be traced to its source release.

### Live position ingest

1. Consume the live position stream from ADS-B.lol and write the received data to the Position Data store.
2. Read airport locations and boundaries from the Airport Data store to associate grounded aircraft with an airport before they take off.
3. Keep position data distinct from flight information. Associate positions with aircraft only when a reliable identifier is available; do not infer a match from a callsign alone.
4. Preserve source identity and observation time so position freshness can be assessed. Update cadence is not yet specified.

## Decisions still open

The single SkyScout aggregation endpoint and separate data stores are the planned architecture. Still to be defined are the endpoint contract, index key designs, the user data schema and access controls, ingestion cadence, cache expiry and refresh rules for image URLs, and failure/retry behavior. The FAA airport dataset and export format, as well as provider limits and PlaneSpotters.net usage rights, also need confirmation before implementation.
