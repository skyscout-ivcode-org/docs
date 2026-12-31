# Passport system architecture

The Passport system is a separate, regional catalog of aircraft models, airports, and airlines associated with flights through an area. It is a historical-data product, distinct from the live aircraft-position system in [Project architecture](../SkyScout%20Service/architecture.md).

The catalog is built in batches and published as static files in S3. It supports county, state, and national (initially U.S.) scopes. It does not query or update the live Aircraft Data, Airport Data, Position Data, or User Data stores. The SkyScout app uses the user's own spotting logs to determine which catalog items are checked off; that personalization stays outside the regional catalog files.

Source inventory, availability, licensing, and acquisition details are documented in [Passport ETL data sources](data-sources.md).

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

The Airport Processor builds a versioned airport reference dataset from FAA NASR, supplemented by OurAirports for IATA codes and aliases. See [Airport Reference Database](airport-reference-database.md) for the planned construction and source-to-reference mapping.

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

The Airline Processor compiles a lookup of airline names and IATA/ICAO designators from Wikidata. See [Airline Reference Database](airline-reference-database.md) for the source-field mapping and matching rules.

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

The Flight Record Merge Process reconciles BTS and ADS-B records against each other within the current one-year build, then writes a new internal flight-record dataset while retaining source evidence and leaving ambiguous matches separate.

```mermaid
flowchart LR
    subgraph Inputs["Input data"]
        BTSRecords[("BTS transformed records")]
        ADSBRecords[("ADS-B transformed records")]
    end
    subgraph Business
        FlightRecordMerger["Flight Record Merge Process"]
    end
    subgraph Outputs["Output data"]
        InternalRecords[("Internal flight records")]
    end

    BTSRecords -->|"source records"| FlightRecordMerger
    ADSBRecords -->|"source records"| FlightRecordMerger
    FlightRecordMerger -->|"writes build dataset"| InternalRecords

    class BTSRecords btsData
    class ADSBRecords adsbData
    class InternalRecords flightRecords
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
5. The Flight Record Merge Process compares records from both source datasets within the one-year build and writes a new Internal flight records dataset from scratch. It matches records using the evidence below, preserves source references and provenance, and keeps ambiguous candidates unmerged. A `recordId` identifies a record in that build, not a flight or a cross-source match.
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

The table below documents the example record's field lineage, including which processes can populate each field. The merge process keeps field-level provenance so normalized or derived values can be traced back to their inputs.

| Field | Source | Process | Description |
|---|---|---|---|
| `airline.name`, `airline.iataCode`, `airline.icaoCode` | BTS reporting-carrier code; Wikidata airline lookup; ADS-B.lol `flight` as supporting evidence | BTS Transformer; ADS-B.lol Transformer; Flight Record Merge Process | Resolved airline identity and known designator codes. |
| `flightNumber` | BTS reported flight number; ADS-B.lol `flight` is not assumed to be a flight number | BTS Transformer; Flight Record Merge Process | BTS-reported flight number; an ADS-B callsign is not treated as one automatically. |
| `aircraftHex` | ADS-B.lol `hex` | ADS-B.lol Transformer; Flight Record Merge Process | Aircraft's Mode S hex address, kept as text. |
| `tailNumber` | BTS `Tail_Number`; FAA aircraft registry for ADS-B.lol records | BTS Transformer; ADS-B.lol Transformer; Flight Record Merge Process | Aircraft registration, distinct from its model and hex address. |
| `aircraft.manufacturer`, `aircraft.model` | FAA aircraft registry (`MASTER.txt` joined to `ACFTREF.txt`) | BTS Transformer; ADS-B.lol Transformer; Flight Record Merge Process | Airframe manufacturer and model, not an individual aircraft identity. |
| `departureDateTimeUtc` | BTS `FlightDate` and actual `DepTime`; ADS-B.lol per-point timestamps; airport time-zone rules (reference source TBD) | BTS Transformer; ADS-B.lol Transformer; Flight Record Merge Process | Departure instant normalized to UTC, including date and time; ADS-B-only values are inferred from the trace. |
| `arrivalDateTimeUtc` | BTS actual `ArrTime`; ADS-B.lol per-point timestamps; airport time-zone rules (reference source TBD) | BTS Transformer; ADS-B.lol Transformer; Flight Record Merge Process | Arrival instant normalized to UTC; ADS-B-only values are inferred from the trace. |
| `originAirport.*`, `destinationAirport.*` | BTS airport codes; ADS-B.lol endpoint coordinates; versioned FAA NASR and OurAirports references | BTS Transformer; ADS-B.lol Transformer; Flight Record Merge Process | Resolved airport details for the flight endpoints; ADS-B-derived endpoints are inferred. |
| `regions[].stateName`, `regions[].countyName` | Census TIGER/Line boundaries | Route Processor | Names of every state and county intersected by the selected route geometry. |
| `regions[].stateCode` | USPS state-code mapping | Route Processor | Two-letter USPS code for each intersected state. |
| `regions[].countyGeoid` | Census TIGER/Line `GEOID` | Route Processor | Five-digit state-and-county identifier, stored as text to preserve leading zeroes. |
| `geometry.type`, `geometry.coordinates` | ADS-B.lol observed trace; FAA Preferred Route geometry is temporary analysis input only | ADS-B.lol Transformer; Flight Record Merge Process | Observed flight path as GeoJSON WGS 84 coordinates in `[longitude, latitude]` order. |

The Flight Record Merge Process uses three required signals to determine whether a BTS record and an ADS-B leg describe the same flight:

| Match datapoint | BTS provides | ADS-B.lol provides | How to compare and limitations |
|---|---|---|---|
| Aircraft identity | `Tail_Number` | `hex` | Map ADS-B hex to a registration using a time-valid aircraft registry reference, then compare with the BTS tail number. If the mapping is unavailable or ambiguous for the flight date, do not automatically join. |
| Departure date/time | `FlightDate` and actual `DepTime` when available; BTS time is origin-local `hhmm` | Per-point timestamps, used to infer the leg's departure time | Treat `FlightDate` as the departure date. Compare normalized UTC departure instants within a validated tolerance. If either source lacks a usable departure time, do not automatically join. |
| Airport pair and direction | `Origin` and `Dest` airport codes | Position coordinates at the beginning and end of the segmented leg | Resolve BTS codes by code system and value, and ADS-B coordinates by proximity to the airport reference. ADS-B airport assignments are inferred; if either endpoint is ambiguous or unresolved, do not automatically join. |
| Airline and flight designator (supporting only) | Reporting carrier and reported flight number | Raw `flight` value, when present | Use as corroborating evidence, not as a required exact match. |

Treat BTS `FlightDate` as the departure/operating date, not the arrival date. Preserve BTS local `DepTime` and `ArrTime` values in the source record; derive UTC timestamps for the merged record using the origin and destination airport time zones and applicable daylight-saving rules. The arrival timestamp may fall on a different date.

Merge only when all three required signals are consistent and support one unique match; otherwise, keep the records separate. Aircraft identity, departure date, or airport pair alone is insufficient to identify a flight reliably.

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

## ADS-B.lol ODbL and public release

The ADS-B.lol historical archive is licensed under the [Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Public catalog releases must meet the applicable attribution, share-alike, and derivative-data access conditions. ODbL applies to database rights, not the ETL software; have the legal classification of the merged and aggregated outputs reviewed before launch.

- **Public files:** Make the published catalog files and current-release manifest publicly readable from S3. Public access can be limited to those release objects; the bucket and unrelated contents do not need to be public.
- **Attribution:** Associate a notice with each release stating that it contains information from the ADS-B.lol historical database, that the source is available under ODbL 1.0, and linking to the archive and license. Include the one-year data window, exact archive release identifiers, and a description of transformations such as filtering, flight-leg segmentation, matching, region assignment, and aggregation. Preserve upstream license and database-right notices.
- **Share-alike:** Any derivative database that is publicly used must be offered under ODbL 1.0 or a compatible license. Keep source provenance and applicable data licenses identifiable when combining ADS-B.lol records with BTS or other sources; do not assume the ODbL applies to unrelated datasets or application code.
- **Access to derived data:** For public use of a derivative database or a produced work from one, offer recipients, free online, either a machine-readable copy of the derivative database or a file containing the complete alterations/additional contents or the method used to make them. Publish the selected offer alongside each catalog release.
- **Temporary build databases:** Because H2 working databases are discarded after the annual full rebuild, preserve exact input-release identifiers and a reproducible build method, or publish the required machine-readable derivative/alteration artifact. Confirm with legal counsel which option satisfies ODbL 1.0 for the final output.

## Static file publication

- Publish separate catalog files for county, state, and U.S. national scopes. A state or national file can be generated from the same source-attributed contributions as its county files.
- Store immutable, versioned build output in S3. Make the catalog files and manifest publicly readable, then update the manifest to select the current release only after all files and license/provenance notices are complete; retain older releases for rollback.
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
