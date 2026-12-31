# Airline Reference Database

This document maps Passport airline roll-ups to source records and defines how Wikidata, FAA, IATA, BTS, and ADS-B.lol data are used for the airline reference. Wikidata and FAA operator designators supply candidate source records. IATA's public code search is available for manual verification; BTS supplies reporting-carrier identifiers and codes; ADS-B.lol `flight` values provide observed evidence.

Discover candidate source records from identifiers observed in ADS-B historical data for flights through U.S. airspace, then use Wikidata to resolve and enrich those candidates. This can include airlines from anywhere in the world whose flights appear in the U.S. data without requiring a full global roster. Preserve each source record's identity, name, IATA designator, and ICAO designator, then map records to the intended Passport brand roll-up. The 2026 BTS crosswalk below is only a source-specific aid for resolving BTS records; it does not define the airline set.

There is no single code that safely joins every source to Wikidata. Keep code system, source identity, source-specific airline name, and source snapshot with each mapping. `airlineKey` is the internal Passport roll-up identity; it can group multiple source records when they represent the same intended brand. Wikidata's `brand` property (P1716) points to another Wikidata item when present, but it is not a guaranteed brand-name string or a complete roll-up crosswalk.

Use the passenger-facing brand as the roll-up boundary for airline and service records. Merge clearly equivalent brand names and documented brand variants, while retaining each source record and name in the code table. The high-recall reference also retains non-airline FAA candidates; any corporate-brand roll-up for those records must be explicit and preserve source identity. Do not merge solely because names look similar or because operators share a corporate parent; leave uncertain matches separate.

For candidates without a separately established brand, the existing candidate name is retained as the roll-up label. Such singleton labels are not necessarily verified Wikidata brand claims.

## Discovering candidates from ADS-B history

- Retain each raw ADS-B.lol `flight` value with its source record and timestamp, then deduplicate observed values for U.S. airspace and the ETL time window.
- Treat a value as an airline-code candidate only when its format and surrounding record support that interpretation. The value may instead be a flight name or aircraft registration; do not assume that its first two or three characters are an airline code.
- Where a candidate designator is confirmed as ICAO, resolve it against Wikidata `P230`; resolve an IATA code against `P229` only when the source provides evidence for that code system. Keep the two code systems separate.
- Preserve unmatched or ambiguous values for review. A recognized prefix can suggest an airline, but it does not by itself prove the track's airline identity.

For the 2026 candidate build, [`scripts/compile_adsb_2026_airline_candidates.js`](../../scripts/compile_adsb_2026_airline_candidates.js) scans extracted readsb trace files and keeps `flight` values observed at positions inside the supplied U.S. boundary GeoJSON. It deduplicates values case-insensitively, preserves an example source value, and records the first and last trace filenames. It writes one CSV of distinct values and a second CSV aggregating tentative ICAO-like or IATA-like prefixes. These prefix classifications are discovery hints, not confirmed airline codes. The script does not download the daily archives; the ADS-B.lol 2026 global release repository is multi-terabyte, so acquire only the data the build can process and retain the release provenance.

Example (after extracting the desired 2026 daily trace archives and preparing a GeoJSON of U.S. state boundaries):

```powershell
node scripts\compile_adsb_2026_airline_candidates.js `
  --trace-dir C:\data\adsb\2026 `
  --us-geojson C:\data\boundaries\us-states.geojson `
  --output-dir C:\data\adsb\compiled
```

### 2026 one-day pilot

The pilot used the ADS-B.lol [December 29, 2026 `prod-0` release](https://github.com/adsblol/globe_history_2026/releases/tag/v2026.12.29-planes-readsb-prod-0). It scanned 61,722 trace files and found 48,114 distinct normalized `flight` values, including 733 syntactic prefix candidates (597 ICAO-like and 136 IATA-like).

For this pilot, the supplied boundary was the [PublicaMundi U.S. states GeoJSON](https://raw.githubusercontent.com/PublicaMundi/MappingAPI/master/data/geojson/us-states.json), which includes the 50 states, District of Columbia, and Puerto Rico. This is a land-polygon filter, not an FAA airspace boundary; it excludes other U.S. territories and offshore U.S. airspace. The 733 prefixes are not confirmed airline codes and require matching against Wikidata and review. A month of releases may reveal more operators, but cannot guarantee seasonal or infrequent services are covered; at the current daily size, 30 production archives would be roughly 95 GiB.

An exact Wikidata lookup was then run on December 30, 2026, checking every candidate prefix against both IATA (`P229`) and ICAO (`P230`) properties. Of 733 candidate prefixes, 419 matched at least one item: 281 matched one item and 138 matched multiple items; 314 were unmatched. These produced 601 distinct candidate items, and 42 items were reached by observed candidates matching both code properties. The lookup is not a final assignment: reused and historical codes and false-positive callsign prefixes still need review.

The normalized pilot lists are intentionally high-recall. The initial FAA import was scoped to U.S.-country rows with valid three-letter designators; 1,224 FAA records were added, including operators that are not scheduled airlines. The initial import reused keys for 64 normalized company-name matches and 61 unique ICAO-designator matches, and created 1,099 additional keys. A later check of the full FAA table against the 78 unknown ICAO-like codes found 57 additional source records. After brand roll-ups and removal of unnamed Wikidata-only entries, [known-airlines.csv](../../data/airline-database/2026-12-30/known-airlines.csv) has 1,712 roll-up rows. This is a candidate reference, not a confirmed roster; unrelated or historical items may be included.

See the [Airline Database README](../../data/airline-database/README.md) for how this reference combines defined data sources with manual brand curation, and how dated directories version its files.

`known-airlines.csv` has one `airlineKey` and `brand` per current roll-up. `known-airline-codes.csv` has 1,894 source records: 1,799 original Wikidata and U.S.-scoped FAA records, 57 additional FAA records matched from the full Chapter 3 source, and 38 IATA records (24 from the earlier name-based checks and 14 from searching unknown IATA-like values). Each source record retains its source-specific `airlineName`, separate `iata` and `icao` columns, and `source` and `sourceId`. IATA's public search supplies no stable source-record ID or ICAO designator, so those fields are blank on IATA rows. FAA `airlineName` values retain source capitalization; `brand` labels are formatted for display without city/state suffixes. The original source table has 575 named Wikidata records, 41 of which include both code systems; the initial U.S.-scoped FAA import supplied 1,224 records. The earlier IATA pass checked 215 brand keys with existing Wikidata IATA candidates and added 24 exact name/code matches. A subsequent code-based search checked all 51 unknown IATA-like values and found 14 exact code entries. The IATA search also returned `G6*` for `G6` and `2I*` for `21`; these non-exact results remain unresolved. The full FAA table was checked against all 78 unknown ICAO-like values, and 57 matching source records were added. General attribution and future lookup links are in [sources.md](../../data/airline-database/2026-12-30/sources.md). A code can point to multiple source records and roll-ups. The [2026-12-30 brand roll-up review](../../data/airline-database/2026-12-30/brand-rollup-review-2026-12-30.md) records the evidence and limitations for additional brand-level mappings. Virgin Atlantic, Virgin Atlantic Little Red, Virgin Sun Airlines, and Virgin America share `AIR-0585`; their individual names, source IDs, and codes remain in the code table. Other shared-brand roll-ups include Boeing, Cargo B Airlines, Avianca Costa Rica, British Airways, Eastern Airlines, Frost Air, National Airlines, Piedmont Airlines, and USAC Airways. The [unknown-airline-codes.csv](../../data/airline-database/2026-12-30/unknown-airline-codes.csv) now has 58 rows: 54 unmatched values and 4 unresolved code values whose Wikidata candidates lack usable names and have no named source mapping. Their candidate QIDs are retained; flight-count fields are blank where the discarded source rows did not retain those counts. Exact matches do not establish that a code was active on the sample date.

## Manually curated BTS-to-Wikidata crosswalk

Create a small crosswalk that records reviewed matches between BTS carrier identities and Wikidata airline items. A person can reconcile spelling differences such as “Southwest” versus “South West” by inspecting the available names, codes, and source records. Those values support the decision; the runtime join uses the source IDs recorded after review, not fuzzy name matching.

| Crosswalk value | BTS value | Wikidata value | Use |
|---|---|---|---|
| `btsDotCarrierId` | `DOT_ID_Reporting_Airline` | — | BTS-side join key. |
| `btsReportingCarrierCode` | `Reporting_Airline` | — | Preserve the BTS code for audit; do not strip a numeric suffix or treat it as a Wikidata code. |
| `btsIataCode` | `IATA_CODE_Reporting_Airline` | — | Preserve as matching evidence; codes can be reused and are not sufficient by themselves. |
| `wikidataQid` | — | Wikidata item ID | Wikidata-side join key to the compiled airline reference. |
| `validFrom`, `validTo` | BTS carrier/date history when available; otherwise reviewed mapping period | Wikidata item history when relevant | Bound a mapping when carrier identity changes over time. Do not invent dates; leave unknown bounds explicit. |
| `matchStatus`, `reviewNotes` | Human review | Human review | Mark the mapping resolved only when the evidence supports one airline; keep ambiguous candidates unresolved. |

Use one resolved crosswalk row per BTS carrier identity and applicable period. If the source data does not provide a `DOT_ID_Reporting_Airline`, retain an explicit exception mapping and its source context rather than silently falling back to an unqualified code match.

### Values needed for a crosswalk row

The monthly BTS files provide the DOT ID, reporting and IATA codes, and record date. Wikidata provides the QID, label, and designators. The manual work is choosing which Wikidata item represents the BTS carrier and confirming whether that mapping is time-bounded.

| Crosswalk column | Required input | Who supplies it |
|---|---|---|
| `btsDotCarrierId` | Exact `DOT_ID_Reporting_Airline` value | Loaded from BTS; manually confirm the carrier record if ambiguous. |
| `wikidataQid` | Wikidata item ID selected for that carrier | Human-reviewed mapping; this is the essential crosswalk decision. |
| `icaoCode` | Wikidata `P230` value | Automatically loaded from Wikidata; keep separate from the BTS IATA code. |
| `validFrom`, `validTo` | Dates only when the mapping applies to a limited period | Human-reviewed from dated source evidence; otherwise leave the bounds open and record the rationale. |
| `matchStatus` | `resolved`, `unresolved`, or `ambiguous` | Set during review; only `resolved` rows are used to enrich records. |
| `reviewNotes` | Short reason and supporting evidence for the mapping | Human reviewer; include any name/code conflict or source reference. |

Keep `Reporting_Airline`, `IATA_CODE_Reporting_Airline`, the BTS record date, and Wikidata's English label, `P229`, and `P230` available beside the crosswalk row as review evidence. Store IATA and ICAO values in separate columns; do not combine them into a generic alias field.

Example template (placeholders, not a resolved mapping):

| `btsDotCarrierId` | `wikidataQid` | `validFrom` | `validTo` | `matchStatus` | `reviewNotes` |
|---|---|---|---|---|---|
| `<DOT_ID_Reporting_Airline>` | `<reviewed Wikidata QID>` | `<date or blank>` | `<date or blank>` | `resolved` | `BTS carrier and Wikidata item reviewed; note code/name evidence and any date limits.`

## 2026 candidate crosswalk

The provisional BTS-to-Wikidata candidate mappings compiled from the January–October 2026 source archives are documented separately in [2026 Airline Crosswalk](airline-reference-2026-crosswalk.md). They are not approved for runtime joins until reviewed.

## Dataset join path

Do not join the three datasets directly on a code string. Preserve the Wikidata QID as a source identity, resolve BTS records with the reviewed BTS-to-Wikidata crosswalk, and then use the mapped `airlineKey` for the Passport brand roll-up:

1. **Build source records and roll-ups.** Retain one source record per Wikidata item, with its QID, English label, and explicit IATA (`P229`) and ICAO (`P230`) designators. Map source records to a shared `airlineKey` only when the intended brand roll-up is supported; one roll-up can contain multiple source records.
2. **Resolve BTS carriers through a crosswalk.** For each BTS reporting-carrier identity, retain `DOT_ID_Reporting_Airline`, `Reporting_Airline`, and `IATA_CODE_Reporting_Airline` separately. Map `DOT_ID_Reporting_Airline` to a `wikidataQid` in a reviewed crosswalk. Use the DOT carrier identity, IATA code, and record date as evidence; if a carrier name is needed, obtain it from a separately documented source because it is not in the monthly BTS files. Do not use a code as the crosswalk's sole key. Add a validity period when the mapping changes over time. Do not guess when a BTS carrier has multiple plausible Wikidata matches.
3. **Enrich BTS records.** Join each BTS record to the crosswalk by `DOT_ID_Reporting_Airline` and the record's `FlightDate` when the mapping is time-bounded, then join the resulting `wikidataQid` to its source record and `airlineKey`. Preserve the BTS code and crosswalk provenance on the record.
4. **Resolve ADS-B airline data only through flight matching.** First match an ADS-B leg to a BTS flight using the required aircraft, departure-time, and airport-pair signals described in the architecture. If that match is accepted, inherit the resolved BTS airline and its provenance. Do not use the raw ADS-B `flight` value as a direct join key. For ADS-B-only tracks, leave the airline unresolved unless independent evidence confirms a candidate.

The BTS-to-Wikidata crosswalk is necessary because BTS's carrier IDs are not Wikidata IDs, and a carrier code alone can be reused. Seed candidate mappings from the BTS DOT carrier ID and explicit IATA code against Wikidata's label and `P229`, then review the carrier identity and applicable dates before marking a mapping resolved. Keep unresolved candidates in the miss log.

| Passport value | Wikidata value | BTS value | ADS-B.lol value | isKey |
|---|---|---|---|---|
| `brand` | Candidate label or Wikidata `P1716` item label | — | — | **No** — labels are not identifiers, and P1716 is not guaranteed. `airlineKey` is the reviewed Passport roll-up identity. |
| `wikidataQid` | Wikidata item ID (for example, `Q308952`) | — | — | **No** — Wikidata-local identity only; it is not shared with BTS or ADS-B.lol. |
| `iataCode` | `P229` (IATA airline designator) | `IATA_CODE_Reporting_Airline` | Possible prefix in `flight` | **No** — an IATA code is a candidate match only. BTS documents that codes can be reused over time; an ADS-B prefix is not sufficient evidence by itself. |
| `icaoCode` | `P230` (ICAO airline designator) | — | Possible prefix in `flight` | **No** — ADS-B `flight` is not guaranteed to be an airline callsign or to contain a reliably identifiable ICAO prefix. |
| `btsReportingCarrierCode` | — | `Reporting_Airline` | — | **No** — BTS's unique carrier code can include a numeric suffix (for example, `PA(1)`) to distinguish earlier users of a code. Do not strip the suffix or equate it directly with an IATA/ICAO designator. |
| `btsDotCarrierId` | — | `DOT_ID_Reporting_Airline` | — | **No** — identifies a carrier in BTS data; Wikidata does not provide this source field as a shared key. Retain it to disambiguate BTS records and source-code mappings. |
| `flightNumber` | — | `Flight_Number_Reporting_Airline` | Raw `flight` value | **No** — BTS provides the reported flight number separately. ADS-B `flight` may instead be a callsign, flight name, or registration; retain it raw and use only as corroborating evidence. |
| `sourceReferences` | Wikidata item ID | BTS reporting-carrier code and DOT carrier ID | Aircraft/day trace source record | **No** — retain source-local identities and their source names; do not infer a cross-source identity from matching text. |
| `wikidataSnapshot` | Retrieval timestamp and downloaded/query result identity | — | — | **No** — identifies the Wikidata input used for the build, not an airline effective date. |

## Identity and matching rules

- Preserve one source record per Wikidata airline item that has a usable name and/or airline designator. Preserve its QID and exact `P229` and `P230` values; do not infer one code system from the other. Assign source records to a shared roll-up only when the brand relationship is supported.
- Keep BTS `Reporting_Airline`, `DOT_ID_Reporting_Airline`, and `IATA_CODE_Reporting_Airline` as distinct fields. BTS documents `Reporting_Airline` as the unique carrier code and says a numeric suffix distinguishes earlier users when a code is reused. Its `DOT_ID_Reporting_Airline` identifies a unique carrier under the same DOT certificate. Its `IATA_CODE_Reporting_Airline` is an IATA-assigned code that may have been assigned to different carriers over time.
- An IATA code match between `IATA_CODE_Reporting_Airline` and Wikidata `P229` can produce a candidate, but it is not sufficient to resolve an airline by itself. Resolve conflicts using the BTS DOT carrier ID, the record's date, other source evidence, and review; retain unresolved or ambiguous mappings instead of guessing.
- Do not use the BTS reporting-carrier code or DOT carrier ID as if it were a Wikidata identifier. Record an explicit, reviewed source-code mapping when a BTS carrier is resolved to a Wikidata item.
- Treat ADS-B.lol `flight` as raw supporting evidence. Do not assume it is a flight number or that prefix length alone identifies IATA versus ICAO. A recognized designator-plus-number pattern may yield a candidate, not a confirmed airline.
- If an ADS-B record is merged with a BTS record, use the resolved BTS airline information and retain provenance. An unmatched ADS-B track may have no resolved airline.
- Keep unresolved and conflicting source codes in an airline-code miss log, with source, source record, raw code and code system, date, candidate mappings, review status, and disposition. Reprocess affected records after an approved mapping change. 

## Primary key and lookup indexes

These are lookup-design recommendations for the compiled airline reference. Validate indexes against implemented query shapes and the selected database engine.

- **Roll-up primary key:** `airlineKey`, for one current brand-level Passport entry. Keep Wikidata QIDs and FAA designators as source identities in `known-airline-codes.csv`; neither is the roll-up key. If source records are stored for multiple snapshots, retain the snapshot with the source record.
- **IATA lookup:** non-unique index on `iataCode`. Codes can be reused over time or associated with conflicting source mappings; do not enforce uniqueness.
- **ICAO lookup:** non-unique index on `icaoCode`. Keep the code system explicit and do not infer identity from text alone.
- **BTS crosswalk lookup:** index `btsDotCarrierId` and apply the record date against `validFrom`/`validTo` when the mapping is time-bounded. Join the resolved crosswalk row's `wikidataQid` to the airline reference. Keep `btsReportingCarrierCode` as audit data, not as the primary join key.
- **Name lookup:** add a search index only if queries need name-based lookup. A name is not an identity key.
- Do not index ADS-B `flight` as an airline identifier. Retain it with the ADS-B source record and use it only as supporting evidence.

## Source documentation

- [Wikidata IATA airline designator (P229)](https://www.wikidata.org/wiki/Property:P229)
- [Wikidata ICAO airline designator (P230)](https://www.wikidata.org/wiki/Property:P230)
- [Wikidata brand (P1716)](https://www.wikidata.org/wiki/Property:P1716)
- [BTS Reporting Carrier On-Time Performance field descriptions](https://www.transtats.bts.gov/Fields.asp?gnoyr_VQ=FGJ)
- [2026 Airline Crosswalk](airline-reference-2026-crosswalk.md)
- [ADS-B.lol historical data documentation](https://www.adsb.lol/docs/open-data/historical)
- [readsb trace JSON schema](https://github.com/wiedehopf/readsb/blob/dev/README-json.md#trace-jsons)
