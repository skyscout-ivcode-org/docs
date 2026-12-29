# Passport system architecture

The Passport system is a separate, regional catalog of aircraft models, airports, and airlines associated with flights through an area. It is a historical-data product, distinct from the live aircraft-position system in [Project architecture](../SkyScout%20Service/architecture.md).

The catalog is built in batches and published as static files in S3. It supports county, state, and national (initially U.S.) scopes. It does not query or update the live Aircraft Data, Airport Data, Position Data, or User Data stores. The SkyScout app uses the user's own spotting logs to determine which catalog items are checked off; that personalization stays outside the regional catalog files.

## Architecture

### 1. Big-picture processing timeline

This view shows process names, lanes, and relative phase order, not storage or elapsed runtime. Tasks sharing a phase overlap to show possible concurrency; the phase labels are schematic, not duration estimates. Process details are described in the corresponding sections below.

```mermaid
gantt
    title Passport big-picture processing timeline
    dateFormat YYYY-MM-DD
    axisFormat Phase %d
    todayMarker off

    Airport Processor :airport, 1970-01-01, 1d
    Airline Processor :airline, 1970-01-01, 1d

    BTS Transformer :bts, 1970-01-02, 1d
    ADS-B.lol Transformer :adsb, 1970-01-02, 1d

    Flight Record Merge Process :merge, 1970-01-03, 1d
    Route Processor :regions, 1970-01-04, 1d

    Catalog Aggregation Process :aggregate, 1970-01-05, 1d
    Catalog Publishing Process :publish, 1970-01-06, 1d
```

### 2. Focused architecture views

These are static component architecture views, not request/response sequences. Each processor reads input datasets and writes a separate output dataset; build triggers are omitted. Matching data entities use the same border color across diagrams. Arrows show data flow, not process timing. The SkyScout app is shown only as an external consumer in the catalog-serving view.

#### 2.1 Airport reference build

The Airport Processor builds a versioned airport reference dataset from FAA NASR, supplemented by OurAirports for IATA codes and aliases.

```mermaid
flowchart LR
    subgraph Inputs["Input data"]
        NASR["FAA NASR"]
        OurAirports["OurAirports"]
    end
    subgraph Business
        AirportProcessor["Airport Processor"]
    end
    subgraph Outputs["Output data"]
        AirportReference[("Airport reference database")]
    end

    NASR -->|"airport data"| AirportProcessor
    OurAirports -->|"IATA codes"| AirportProcessor
    AirportProcessor -->|"writes"| AirportReference

    class AirportReference airportData
    classDef airportData stroke:#15803d,stroke-width:3px
```

#### 2.2 Airline lookup compilation

The Airline Processor compiles a lookup of airline names and IATA/ICAO designators from Wikidata.

```mermaid
flowchart LR
    subgraph Inputs["Input data"]
        Wikidata["Wikidata airline designators"]
    end
    subgraph Business
        AirlineProcessor["Airline Processor"]
    end
    subgraph Outputs["Output data"]
        AirlineLookup[("Compiled airline lookup")]
    end

    Wikidata -->|"designators"| AirlineProcessor
    AirlineProcessor -->|"writes"| AirlineLookup

    class AirlineLookup airlineData
    classDef airlineData stroke:#7e22ce,stroke-width:3px
```

#### 2.3 BTS ingestion

The BTS Transformer normalizes BTS flight records and enriches them with airport, airline, and aircraft-reference data, then writes a source-specific dataset with provenance.

```mermaid
flowchart LR
    subgraph Inputs["Input data"]
        BTSRecords["BTS flight records"]
        AirportReference[("Airport reference database")]
        AirlineLookup[("Compiled airline lookup")]
        FAAAircraft["FAA aircraft reference"]
    end
    subgraph Business
        BTSTransformer["BTS Transformer"]
    end
    subgraph Outputs["Output data"]
        BTSRecordsOut[("BTS transformed records")]
    end

    BTSRecords -->|"records"| BTSTransformer
    AirportReference -->|"airport lookup"| BTSTransformer
    AirlineLookup -->|"airline lookup"| BTSTransformer
    FAAAircraft -->|"aircraft reference"| BTSTransformer
    BTSTransformer -->|"writes"| BTSRecordsOut

    class AirportReference airportData
    class AirlineLookup airlineData
    class FAAAircraft aircraftData
    class BTSRecordsOut btsData
    classDef airportData stroke:#15803d,stroke-width:3px
    classDef airlineData stroke:#7e22ce,stroke-width:3px
    classDef aircraftData stroke:#c2410c,stroke-width:3px
    classDef btsData stroke:#be123c,stroke-width:3px
```

#### 2.4 ADS-B transformation

The ADS-B.lol Transformer segments daily aircraft traces into flight legs, infers airport endpoints, and writes enriched records with source provenance and geometry.

```mermaid
flowchart LR
    subgraph Inputs["Input data"]
        ADSBArchive["ADS-B.lol historical archives"]
        AirportReference[("Airport reference database")]
        AirlineLookup[("Compiled airline lookup")]
        FAAAircraft["FAA aircraft reference"]
    end
    subgraph Business
        ADSBTransformer["ADS-B.lol Transformer"]
    end
    subgraph Outputs["Output data"]
        ADSBRecordsOut[("ADS-B transformed records")]
    end

    ADSBArchive -->|"traces"| ADSBTransformer
    AirportReference -->|"airport lookup"| ADSBTransformer
    FAAAircraft -->|"hex mapping"| ADSBTransformer
    AirlineLookup -->|"callsign lookup"| ADSBTransformer
    ADSBTransformer -->|"writes"| ADSBRecordsOut

    class AirportReference airportData
    class AirlineLookup airlineData
    class FAAAircraft aircraftData
    class ADSBRecordsOut adsbData
    classDef airportData stroke:#15803d,stroke-width:3px
    classDef airlineData stroke:#7e22ce,stroke-width:3px
    classDef aircraftData stroke:#c2410c,stroke-width:3px
    classDef adsbData stroke:#dc2626,stroke-width:3px
```

#### 2.5 Flight record merge

The Flight Record Merge Process reconciles BTS and ADS-B records against each other and the previous internal-record generation, then writes a new generation while retaining source evidence and leaving ambiguous matches separate.

```mermaid
flowchart LR
    subgraph Inputs["Input data"]
        BTSRecords[("BTS transformed records")]
        ADSBRecords[("ADS-B transformed records")]
        PreviousRecords[("Previous internal flight records")]
    end
    subgraph Business
        FlightRecordMerger["Flight Record Merge Process"]
    end
    subgraph Outputs["Output data"]
        InternalRecords[("Internal flight records")]
    end

    BTSRecords -->|"source records"| FlightRecordMerger
    ADSBRecords -->|"source records"| FlightRecordMerger
    PreviousRecords -->|"prior generation"| FlightRecordMerger
    FlightRecordMerger -->|"writes next generation"| InternalRecords

    class BTSRecords btsData
    class ADSBRecords adsbData
    class PreviousRecords,InternalRecords flightRecords
    classDef btsData stroke:#be123c,stroke-width:3px
    classDef adsbData stroke:#dc2626,stroke-width:3px
    classDef flightRecords stroke:#2563eb,stroke-width:3px
```

#### 2.6 Route processing and region assignment

The Route Processor uses observed tracks or temporary FAA Preferred Route geometry to assign intersected states and counties, then writes a separate region-assigned dataset.

```mermaid
flowchart LR
    subgraph Inputs["Input data"]
        HistoricalRecords[("Internal flight records")]
        PreferredRoutes["FAA Preferred Routes"]
        FAAReferences["FAA route and fix references"]
        CountyBoundaries["Census TIGER/Line boundaries"]
    end
    subgraph Business
        RouteProcessor["Route Processor"]
    end
    subgraph Outputs["Output data"]
        RegionAssignedRecords[("Region-assigned flight records")]
    end

    HistoricalRecords -->|"flight records"| RouteProcessor
    PreferredRoutes -->|"route options"| RouteProcessor
    FAAReferences -->|"route fixes"| RouteProcessor
    CountyBoundaries -->|"boundaries"| RouteProcessor
    RouteProcessor -->|"writes"| RegionAssignedRecords

    class HistoricalRecords flightRecords
    class RegionAssignedRecords regionRecords
    classDef flightRecords stroke:#2563eb,stroke-width:3px
    classDef regionRecords stroke:#0891b2,stroke-width:3px
```

#### 2.7 Catalog aggregation

The Catalog Aggregation Process summarizes region-assigned records by county, state, and national scope, writing a separate aggregated catalog dataset.

```mermaid
flowchart LR
    subgraph Inputs["Input data"]
        RegionRecords[("Region-assigned flight records")]
    end
    subgraph Business
        Aggregator["Catalog Aggregation Process"]
    end
    subgraph Outputs["Output data"]
        AggregateDB[("Aggregated catalog database")]
    end

    RegionRecords -->|"region-assigned records"| Aggregator
    Aggregator -->|"writes"| AggregateDB

    class RegionRecords regionRecords
    class AggregateDB aggregateData
    classDef regionRecords stroke:#0891b2,stroke-width:3px
    classDef aggregateData stroke:#0f766e,stroke-width:3px
```

#### 2.8 Catalog publishing and serving

The Catalog Publishing Process creates versioned S3 catalog files and updates the current-release manifest after the files are complete; the SkyScout app uses those outputs for the selected scope.

```mermaid
flowchart LR
    App["SkyScout app"]
    subgraph Inputs["Input data"]
        AggregateDB[("Aggregated catalog database")]
    end
    subgraph Business
        Publisher["Catalog Publishing Process"]
    end
    subgraph Outputs["Output data"]
        S3[("S3 catalog files")]
        Manifest["Current-release manifest"]
    end

    AggregateDB -->|"aggregate data"| Publisher
    Publisher -->|"catalog files"| S3
    Publisher -->|"release pointer"| Manifest
    Manifest -->|"release reference"| App
    S3 -->|"catalog file"| App

    class AggregateDB aggregateData
    class S3 publishedFiles
    class Manifest releaseManifest
    classDef aggregateData stroke:#0f766e,stroke-width:3px
    classDef publishedFiles stroke:#b45309,stroke-width:3px
    classDef releaseManifest stroke:#475569,stroke-width:3px
```

## Data flow

1. Build a versioned airport reference database from FAA NASR as the primary U.S. source and OurAirports as a supplement for explicit IATA codes and aliases. Store airport names, code namespaces and aliases, coordinates, source provenance, and snapshot/effective dates; do not assign an internal airport ID.
2. Compile the airline lookup from Wikidata's IATA/ICAO designators. Build both reference databases before ingesting historical source records.
3. Transform BTS records. Use the airport database to populate origin and destination details, the airline lookup to resolve the reporting carrier, and FAA aircraft reference data to resolve manufacturer/model from the tail number when available. Keep `tailNumber` on each source record, separate from the model-only `aircraft` object. Write the normalized records, source references, and field-level provenance to a BTS transformed-records dataset.
4. Transform ADS-B.lol per-aircraft/day traces into individual flight legs. Use the airport database to infer origin and destination from leg endpoint coordinates, retaining that these airport assignments are inferred. Preserve each ADS-B source reference, raw `flight` value, geometry, `aircraftHex`, and available `tailNumber`; write the normalized records and field-level provenance to a separate ADS-B transformed-records dataset. The source transformers can run concurrently because they write separate datasets and do not reconcile against internal flight records.
5. The Flight Record Merge Process reads both source datasets and the previous internal-record generation, then writes a new Internal flight records dataset. It matches records using the evidence below, preserves source references and provenance, and keeps ambiguous candidates unmerged. A `recordId` identifies a database record, not a flight or a cross-source match.
6. For region assignment, the Route Processor reads Internal flight records and writes a separate Region-assigned flight records dataset. Use an observed ADS-B track when available. For a record without one, an FAA Preferred Route may provide temporary modeled geometry for analysis. Do not treat airport endpoints alone as an observed path.
7. Intersect the selected geometry with county boundaries and attach every intersected `stateName`/`stateCode`/`countyName`/`countyGeoid` entry to the region-assigned record. Use the two-letter USPS state code and the Census five-digit county GEOID; retain the geometry source and county-boundary vintage as provenance. Do not persist FAA-derived route geometry just for this analysis. The Catalog Aggregator reads the Region-assigned flight records dataset and writes county, state, and U.S. summaries of aircraft models, airports, and airlines to a separate aggregated catalog database. Attribute airline counts only when airline identity is resolved.
8. The Catalog Publisher reads the aggregated catalog database, creates versioned static files in S3, and updates the release manifest only after the files are complete. The client fetches the catalog file for the selected county, state, or U.S. scope and applies check-offs from the user's own logs. Refresh files when source data or the build process changes; Passport does not read user logs or the live system's databases.

## Region-assigned flight record representation

The Route Processor writes region assignments to a separate dataset based on the merged internal flight records. A region-assigned record can retain an observed ADS-B path as a GeoJSON `LineString` using WGS 84 coordinates in `[longitude, latitude]` order. FAA Preferred Route geometry is generated temporarily for region analysis and is not added to the flight record. Each coordinate is a waypoint; each pair of consecutive coordinates is connected by a straight segment. Intermediate coordinates describe bends in the path. They may come from sampled observed positions or from fixes decoded from an FAA route string; they do not have to represent every ADS-B ping or every aircraft turn.

```json
{
  "recordId": "merged-record-id",
  "sourceRecords": [
    {
      "sourceId": "bts",
      "sourceRecordId": "bts-source-record-reference"
    },
    {
      "sourceId": "adsb.lol",
      "sourceRecordId": "adsb-source-record-reference"
    }
  ],
  "airline": {
    "name": "airline-name",
    "iataCode": "UA",
    "icaoCode": "UAL"
  },
  "flightNumber": "flight-number",
  "aircraftHex": "abc123",
  "tailNumber": "N12345",
  "aircraft": {
    "manufacturer": "aircraft-manufacturer",
    "model": "aircraft-model"
  },
  "departureDate": "2026-06-15",
  "departureDateTimeUtc": "2026-06-15T22:40:00Z",
  "arrivalDateTimeUtc": "2026-06-16T01:15:00Z",
  "originAirport": {
    "name": "origin-airport-name",
    "iataCode": "PDX",
    "icaoCode": "KPDX",
    "faaLocationId": "PDX"
  },
  "destinationAirport": {
    "name": "destination-airport-name",
    "iataCode": "SFO",
    "icaoCode": "KSFO",
    "faaLocationId": "SFO"
  },
  "regions": [
    {
      "stateName": "California",
      "stateCode": "CA",
      "countyName": "Los Angeles County",
      "countyGeoid": "06037"
    }
  ],
  "geometry": {
    "type": "LineString",
    "coordinates": [
      [-122.7, 45.6],
      [-120.4, 44.1],
      [-118.4, 34.0]
    ]
  }
}
```

For each region entry, store `stateName`, the two-letter USPS `stateCode`, `countyName`, and `countyGeoid`. Census TIGER/Line supplies `COUNTYFP`, a three-digit county FIPS code within a state, and `GEOID`, the five-digit combination of `STATEFP` and `COUNTYFP`. Store `countyGeoid` as a string so leading zeros are preserved.

The Flight Record Merge Process compares staged BTS and ADS-B records with each other and with candidates in the previous internal-record generation. First segment each ADS-B per-aircraft/day trace in the ADS-B Transformer; a daily trace is not itself one flight. The required match datapoints must be available or resolvable on both sides:

| Match datapoint | BTS provides | ADS-B.lol provides | How to compare and limitations |
|---|---|---|---|
| Aircraft identity (required) | `Tail_Number` | `hex` | Use a time-valid aircraft registry reference to map ADS-B hex to a registration, then compare it with the BTS tail number. If that mapping is unavailable or ambiguous for the flight date, do not automatically join. Preserve `tailNumber` and `aircraftHex` on the flight record; they are separate from the model-level `aircraft` object. |
| Departure date/time (required) | `FlightDate` and actual `DepTime` when available; BTS time is origin-local `hhmm` | Per-point timestamps, used to infer the flight leg's departure time | Treat `FlightDate` as departure date. Convert to UTC with origin time-zone and daylight-saving rules, then compare departure instants within a small window. If actual departure time or a usable ADS-B departure timestamp is missing, do not automatically join. Validate the precise tolerance against actual data. |
| Airport pair and direction (required) | `Origin` and `Dest` airport codes | Position coordinates at the beginning and end of the segmented leg | Resolve BTS codes by code system/value and ADS-B coordinates by proximity to the airport reference database. ADS-B airport assignments are inferred; if either endpoint is ambiguous or unresolved, do not automatically join. |
| Airline and flight designator (supporting) | Reporting carrier and reported flight number | Raw `flight` value when present | BTS reports carrier and flight number separately. ADS-B.lol documents `flight` as a callsign, flight name, or aircraft registration, so do not assume a fixed prefix length or code system. A recognized prefix is supporting evidence only; code-shares and callsign variation can cause differences. |

Treat BTS `FlightDate` as the departure/operating date, not the arrival date. Preserve BTS local `DepTime` and `ArrTime` values in the source record; derive UTC timestamps for the merged record using the origin and destination airport time zones and applicable daylight-saving rules. The arrival timestamp may fall on a different date.

The Flight Record Merge Process compares staged records using all three required datapoints—mapped source aircraft identity, departure date/time, and directional airport pair—when available and consistent. Normalize BTS local time and ADS-B timestamps to UTC before comparison; validate the precise small-window tolerance against actual data and do not assume exact timestamp equality. The airport pair and departure date alone may not distinguish multiple legs by the same aircraft on the same day. Airline and flight-number details are additional supporting evidence, not required exact matches. If exactly one record has a supported match, include the incoming source reference, fields, and provenance in the next generation while preserving its `recordId`. If no unique match is found, create a separate record with its own `recordId`; retain compared values and provenance, and keep ambiguous candidates unmerged. The merge must be idempotent by source record identity, so reprocessing a staged dataset does not create duplicates. It must also prevent competing merge runs from publishing different outputs from the same previous generation. Write a new internal-record generation without modifying the input generation, then promote only a completed output. The precise transaction, locking, or generation-promotion mechanism depends on the selected storage technology. The `recordId` is the only internal identifier. Airline and airport identity uses explicit names and source/reference codes, not generated internal IDs. FAA preferred-route options describe routes, not individual flights, so they have route-option IDs and are associated with a database record only when used to derive its route geometry.

The airline object carries the resolved airline name and IATA/ICAO designators when known; do not create an internal airline ID. Seed the lookup from Wikidata's IATA airline designator (P229) and ICAO airline designator (P230) properties; these are community-maintained structured data under CC0, not an authoritative or guaranteed-complete roster. Map BTS reporting-carrier codes to explicit airline details; BTS provides its reporting carrier separately from its flight number. ADS-B.lol's historical `flight` value is documented as a callsign, flight name, or aircraft registration, up to 8 characters ([readsb trace schema](https://github.com/wiedehopf/readsb/blob/dev/README-json.md#trace-jsons)). Do not assume it always consists of an airline prefix plus a flight number, or that prefix length alone determines IATA versus ICAO. For values that do match a recognized designator-plus-number format, a lookup may produce a candidate; retain the raw value and do not treat that candidate as confirmed without corroboration. If the merge process links an ADS-B record to BTS, use the BTS airline information with its provenance. Do not equate codes solely by their text: IATA codes may be shared, and ambiguous mappings must remain unresolved until supported by other evidence. An unmatched aircraft track can leave the airline fields absent. Include both known codes in the published airline catalog entry.

Maintain an airline-code miss log for source codes that do not resolve to a compiled airline lookup. Track the source and source record, raw code and code system, observed airline name/callsign, first and last seen dates, occurrence count, candidate lookup matches and their references, review status, and manual disposition. Review misses against Wikidata and other available references; update the normalized airline or source-code crosswalk only after evaluation, then mark the miss resolved or classify it as ambiguous, retired, or not an airline. Reprocess the affected records after a mapping change. Continue reviewing each build's misses until known airlines in the input data no longer appear as unresolved misses; keep genuinely unknown or ambiguous cases logged rather than guessing.

| Lookup | Fields | Purpose |
|---|---|---|
| Normalized airline | `name`, `iataCode`, `icaoCode`, Wikidata QID when available | One airline entry with both codes when known; do not assign an internal airline ID. |
| Airline source-code crosswalk | `sourceId`, `sourceRecordId`, `sourceCodeSystem`, `sourceCode`, resolution status, candidate/resolved airline name and codes, Wikidata QID when available | Resolves BTS reporting-carrier codes; ADS-B `flight` values provide candidates only when they match a recognized format. Preserve the source record and code system. |
| Airline-code miss log | Source/code details, candidate lookup matches, first/last seen, count, review status, and disposition | Records unresolved or conflicting mappings for manual evaluation and later reprocessing. |
| Airport reference | `name`, `iataCode`, `icaoCode`, `faaLocationId`, latitude, longitude, coordinate provenance | Compiled airport details used to populate airport objects and resolve endpoint coordinates; include each code only when explicitly supported by a source, without an internal airport ID. |
| Airport-code crosswalk | `sourceId`, `sourceRecordId`, `sourceCodeSystem`, `sourceCode`, resolved airport name and codes, `validFrom`, `validTo` | Resolves each known code and alias by its code system and value, retaining provenance and validity when available. |

The `originAirport` and `destinationAirport` objects carry resolved airport details directly; do not create an internal airport ID. Treat airport codes as a collection of `(code system, code)` values, not as one interchangeable identifier: `faaLocationId` is distinct from `iataCode`, even when their values happen to match. Resolve coordinates by spatial proximity to airport reference coordinates, not by exact coordinate equality; keep the candidate distance and source provenance, and leave the airport unresolved when multiple candidates are plausible. The matching radius and any use of airport boundaries instead of reference points need validation against ADS-B traces. Preserve source fields such as OurAirports `ident` and `gps_code` under their own source/field namespace when their code system is not certain. Do not merge airports or codes based only on equal text; use source identity and geographic/reference evidence. Include all known airport codes in published airport catalog entries, but do not assume any dataset provides every current and historical alias.

The county check must test each line segment against county polygons; checking only whether stored waypoints fall inside a county can miss crossings. If an observed track has a large gap, represent the discontinuous pieces separately as a `MultiLineString` during analysis rather than implying a straight connection. If only airport endpoints are available, the direct segment between them is only the geometry supplied by those endpoints; it is not an FAA route or an observed path. Preserve the source and record reference used for each region assignment, and keep enough waypoints in observed tracks to retain county crossings.

The Passport aircraft object represents a model, not an individual registered airplane. Populate only `aircraft.manufacturer` and `aircraft.model` from FAA aircraft reference data when available, retaining the lookup snapshot and field provenance; leave them absent when they cannot be resolved. Keep `tailNumber` and `aircraftHex` as separate fields on each flight record for source identity, matching, and model resolution; do not use them as the aircraft-model aggregate's identity. Per-coordinate timestamps, altitude, speed, and heading are not required for a two-dimensional county intersection. The final regional catalog can retain the resulting aircraft-model-to-county association and provenance rather than the full track geometry.

## MVP data sources

| Source | Data used | Role and limits |
|---|---|---|
| [BTS Reporting Carrier On-Time Performance](https://www.transtats.bts.gov/Fields.asp?gnoyr_VQ=FGJ) | Flight date, reporting airline and flight number, origin, destination, tail number, and actual departure/arrival times when available; actual times are airport-local `hhmm` | Supplies U.S. reporting-carrier airport pairs and airline identity. It does not include aircraft hex or flown path, and excludes flights outside its reporting scope. |
| [Wikidata IATA airline designator (P229)](https://www.wikidata.org/wiki/Property:P229) and [ICAO airline designator (P230)](https://www.wikidata.org/wiki/Property:P230) | Airline item, name, IATA designator, and ICAO designator | Current open seed for the compiled airline lookup. Structured data is CC0; community-maintained coverage and correctness are not guaranteed. Retain the Wikidata item ID and source snapshot, and manually review misses or conflicts. |
| [OurAirports](https://ourairports.com/data/) | Airport `icao_code`, `iata_code`, `gps_code`, `local_code`, and `ident` fields | Public-domain code supplement for explicit IATA values and other known aliases. Global coverage is not required for the U.S.-focused application. Preserve code-system/source provenance: `ident` and `gps_code` are not guaranteed to be ICAO codes, and the dataset does not promise every alias. |
| [FAA Preferred Routes Database](https://www.fly.faa.gov/rmt/nfdc_preferred_routes_database) | Origin/destination, route string, route type, area, aircraft limitations, altitude, direction, and ARTCC fields; [CSV download](https://www.fly.faa.gov/rmt/data_file/prefroutes_db.csv) | Provides source-attributed route options for airport pairs, not a record of the route a particular flight actually flew. The page publishes an effective date range; historical snapshots for the full BTS year have not been confirmed. |
| [FAA 28-Day NASR Subscription](https://www.faa.gov/air_traffic/flight_info/aeronav/aero_data/NASR_Subscription) and [Airspace Fixes](https://nfdc.faa.gov/nfdcApps/services/ajv5/fixes.jsp) | APT airport records include a FAA Location Identifier and an ICAO Identifier; fix and aeronautical reference data; [Part 95 Consolidation](https://www.faa.gov/air_traffic/flight_info/aeronav/aero_data/Part_95_Consolidation) for published route references | Useful for U.S. airport-code crosswalks and decoding route strings. The FAA Location Identifier is not an explicit IATA field, and non-U.S. airport coverage is limited; supplement with a global source for IATA and other codes. Confirm the specific files and fields needed for route decoding. |
| [FAA Releasable Aircraft Database](https://www.faa.gov/licenses_certificates/aircraft_certification/aircraft_registry/releasable_aircraft_download) | Mode S Code Hex, registration, manufacturer, model, and aircraft reference codes | Maps U.S.-registered aircraft identifiers to manufacturer/model data. Historical tail-number/hex matching and non-U.S. coverage need validation. |
| [U.S. Census TIGER/Line county boundaries](https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html) | County polygon geometry, `STATEFP`, `COUNTYFP`, and `GEOID` | Used to intersect a track or FAA-derived route with counties. Store the five-digit `GEOID` as `countyGeoid` and record the boundary vintage used for each catalog build. |
| [ADS-B.lol historical data](https://www.adsb.lol/docs/open-data/historical) | Per-aircraft/day traces with `hex`, optional `flight` value, and time-stamped latitude/longitude positions | Supplies ADS-B aircraft identity and trace timing/geometry for matching and county crossings. Airport endpoints are inferred from coordinates; `flight` is not a guaranteed airline identifier. Archives cover the whole sky and require batch filtering. The provider documents ODbL 1.0; review attribution and share-alike requirements before use. |

These are proposed MVP inputs, not confirmed integrations. In particular, route-history availability, route-string decoding, and source terms must be validated. Where FAA preferred route geometry is used, retain its source and effective period with the derived state/county memberships.

## Static file publication

- Publish separate catalog files for county, state, and U.S. national scopes. A state or national file can be generated from the same source-attributed contributions as its county files.
- Store immutable, versioned build output in S3. Update a small manifest to select the current release after the files are complete; retain older releases for rollback.
- The client downloads the requested regional file. The catalog files do not contain user-specific check-off state.
- An optional CDN and HTTP caching can reduce repeat object requests. Request and data-transfer costs should be considered alongside S3 storage costs.

## Region and catalog scope

- The supported scopes are county, state, and U.S. national.
- The catalog's subject is known aircraft models, airports, and airlines associated with flights through the region.
- Airport inclusion is based on the endpoints associated with regional flights, not only airports physically inside the county.
- The initial historical period is one year; confirm the exact start/end dates and whether the same period applies to every source.
- The catalog refreshes when source data or the build process changes, rather than continuously.

## After MVP: aggregated user logs

After MVP, aggregated user logs may be added as another source for regional catalog contributions once enough log data has been collected. This is a batch input to the catalog build, not a live query from the Passport service into the User Data store. Each contribution will retain its provenance so it can be distinguished from external-source contributions. The aggregation method, minimum data threshold, privacy/consent requirements, and refresh schedule remain to be decided.

## Decisions still open

Validate the proposed source set, route-string decoding, source terms, and availability of historical FAA preferred-route snapshots; decide how to handle multiple route options for one airport pair; verify historical tail-number-to-hex and aircraft-model matches; select the county-boundary vintage; define the exact one-year period and handling of missing endpoints; and determine how user-log aggregates are produced after MVP.
