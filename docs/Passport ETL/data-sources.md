# Passport ETL data sources

This document tracks external sources used or planned for the Passport historical catalog. Live SkyScout service sources are documented in [SkyScout Service data sources](../SkyScout%20Service/data-sources.md).

## FAA Releasable Aircraft Database

| Property | Details |
|---|---|
| Publisher | Federal Aviation Administration (FAA) |
| Download information | [Releasable Aircraft Database download page](https://www.faa.gov/licenses_certificates/aircraft_certification/aircraft_registry/releasable_aircraft_download) |
| Data archive | [Current database archive](https://registry.faa.gov/database/ReleasableAircraft.zip) |
| Format | ZIP archive containing comma-delimited `.txt` files |
| Published refresh | Daily; the FAA download page says the database is refreshed at 11:30 p.m. Central Time |
| Schema reference | [FAA file layout documentation (PDF)](https://registry.faa.gov/database/ardata.pdf) |
| Cost | Free public download; no data acquisition fee |

Use FAA registration data to resolve aircraft hex to tail number for matching and to enrich records with manufacturer/model. Passport's aircraft aggregation represents manufacturer/model, not individual registered airplanes. The FAA download page is the release information and the layout PDF documents the file structure; neither is a separate aircraft dataset.

### Files used

- `MASTER.txt` provides master registration records and aircraft identifiers.
- `ACFTREF.txt` provides aircraft manufacturer, model, and series reference data.
- `DEREG.txt` provides deregistration and lifecycle/status records for aircraft.
- `ENGINE.txt` provides engine manufacturer and model reference data for optional engine enrichment.

Other files may be present in the archive, including `DOCINDEX.txt`, `RESERVED.txt`, and `DEALER.txt`. They describe document indexes, reserved N-numbers, and dealer-certificate applications, respectively; they are not aircraft registration tables for the core aircraft output.

Within FAA source files, use **Mode S Code Hex** to join master and deregistration records. It is a source-data join key, not the identity of a Passport aircraft-model aggregate. For joins, parsing rules, field meanings, and notes about other archive members, see [FAA aircraft registry source files](../SkyScout%20Service/faa-registry-source-files.md).

## FAA 28-Day NASR Subscription

| Property | Details |
|---|---|
| Publisher | Federal Aviation Administration (FAA) |
| Purpose | U.S. airport identifiers and aeronautical reference data |
| Subscription page | [FAA 28-Day NASR Subscription](https://www.faa.gov/air_traffic/flight_info/aeronav/aero_data/NASR_Subscription) |
| Data and format | Airport and other landing-facility records (APT), location identifiers (LID), fixes, and route references; downloadable CSV and legacy TXT formats |
| Airport code fields | APT includes an FAA Location Identifier and an ICAO Identifier; it does not define a separate IATA field |
| Coverage | U.S.-focused; the APT layout says non-U.S. records are limited and not a complete or official source for non-U.S. facilities |
| Update cycle | 28-day subscription cycles |
| Historical releases | As checked December 28, 2026, the page lists dated archives from at least November 28, 2024 through November 26, 2026, plus the current December 24, 2026 release |
| Status | Planned Passport reference source; not yet integrated |

Use NASR as the primary U.S. airport reference for FAA Location Identifiers and ICAO identifiers, and for aeronautical data needed to resolve FAA route references. See [Airport Reference Database](airport-reference-database.md) for the planned construction and source-to-record mapping. Supporting sources include [FAA Airspace Fixes](https://nfdc.faa.gov/nfdcApps/services/ajv5/fixes.jsp) and [Part 95 Consolidation](https://www.faa.gov/air_traffic/flight_info/aeronav/aero_data/Part_95_Consolidation). For historical aggregation, select the archived snapshot whose effective cycle applies to each flight date, including the snapshot already effective at the start of the period, and retain its effective date with the lookup. These NASR files are reference snapshots, not flight-history data; BTS and ADS-B.lol provide flight records and tracks. Do not treat the FAA Location Identifier as an IATA code merely because the values often coincide.

## FAA Preferred Routes Database

| Property | Details |
|---|---|
| Publisher | Federal Aviation Administration (FAA) |
| Purpose | Route options for airport pairs when a flight has no observed ADS-B track |
| Database | [FAA Preferred Routes Database](https://www.fly.faa.gov/rmt/nfdc_preferred_routes_database) |
| Data download | [CSV download](https://www.fly.faa.gov/rmt/data_file/prefroutes_db.csv) |
| Data used | Origin/destination, route string, route type, area, aircraft limitations, altitude, direction, and ARTCC fields |
| Limitations | Describes route options, not the route a particular flight actually flew. The page publishes an effective date range; historical snapshots for the full BTS year have not been confirmed. |
| Status | Planned; validate historical coverage and route-string decoding before integration |

Use Preferred Routes only as temporary modeled geometry for region analysis. Retain the route source and effective period with derived state/county memberships; do not describe the modeled route as an observed path.

## FAA ICAO Operator Designators

| Property | Details |
|---|---|
| Publisher | Federal Aviation Administration, National Headquarters Aeronautical Information Services |
| Source | [FAA Order JO 7340.2P, Contractions, Chapter 3, Section 1](https://www.faa.gov/air_traffic/publications/atpubs/CNT_html/chap3_section_1.html) |
| Effective version | Effective July 9, 2026; Change 3 |
| Fields used | Company, country, and three-letter operator designator; the listed telephony designator is not included in the current tables |
| Scope | Rows with country `UNITED STATES` and a valid three-letter designator; 1,224 records in the retrieved version. Seven placeholder `...` values were excluded. |
| Limitations | The FAA table includes aircraft operators that are not scheduled airlines and is not a complete roster of every airline flying over the U.S. |
| Status | Scoped U.S. operator designators added to the high-recall airline candidate set |

Use the FAA three-letter designator as an ICAO code source, with `source` set to `FAA JO 7340.2P` and `sourceId` set to the designator. Where a company name matched a known candidate or a designator uniquely matched an existing ICAO value, the source row reuses that internal airline key; otherwise, a new candidate key is assigned.

## U.S. Census TIGER/Line county boundaries

| Property | Details |
|---|---|
| Publisher | U.S. Census Bureau |
| Purpose | County polygon boundaries for assigning state and county membership |
| Data and downloads | [TIGER/Line shapefiles](https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html) |
| Data used | County polygon geometry, `STATEFP`, `COUNTYFP`, and `GEOID` |
| Status | Planned; select and record the boundary vintage for each catalog build |

Intersect each flight's selected geometry with the county polygons. Store the five-digit `GEOID` as `countyGeoid` and retain the boundary vintage used for each catalog build.

## OurAirports

| Property | Details |
|---|---|
| Publisher | OurAirports community |
| Purpose | Supplement the airport lookup with explicit IATA codes and other known airport-code aliases |
| Data downloads | [CSV downloads](https://ourairports.com/data/) |
| Relevant fields | `icao_code`, `iata_code`, `gps_code`, `local_code`, and `ident` |
| Update cadence | The provider says its airport data dump is updated nightly |
| License | Public domain, according to the provider |
| Limitations | Community-maintained, no guarantee of accuracy or fitness; `ident` and `gps_code` are not always ICAO codes and not every alias is guaranteed |
| Status | Planned Passport code-lookup supplement; not yet integrated |

The application is U.S.-focused, so OurAirports is not needed for global coverage. Keep it as a supplementary source for explicit IATA values and aliases that NASR does not identify as IATA.

## Wikidata airline designators

| Property | Details |
|---|---|
| Publisher | Wikidata community |
| Purpose | Seed the compiled airline-code lookup with IATA and ICAO airline designators |
| IATA field | [IATA airline designator (P229)](https://www.wikidata.org/wiki/Property:P229) |
| ICAO field | [ICAO airline designator (P230)](https://www.wikidata.org/wiki/Property:P230) |
| License | Structured data is available under CC0, according to [Wikidata's copyright page](https://www.wikidata.org/wiki/Wikidata:Copyright) |
| Limitations | Community-maintained; completeness and correctness are not guaranteed |
| Status | Used as one seed for the high-recall airline candidate set; unmatched codes remain in the unknown-code list |

See [Airline Reference Database](airline-reference-database.md) for the planned Passport-value mapping, source identity rules, and lookup indexes.

## IATA airline code search

| Property | Details |
|---|---|
| Publisher | International Air Transport Association (IATA) |
| Source | [Official airline and airport code search](https://www.iata.org/en/publications/directories/code-search/) |
| Purpose | Manually verify IATA-assigned two-character airline designators |
| Access | Public interactive search; no subscription required for individual lookups |
| Limitations | The airline search returns up to two results per query. IATA's structured Airline Coding Database is a subscription product; the public search is not a bulk download. |
| Status | Used for 24 exact brand-level matches in the current best-effort pass |

Use the public search to confirm a candidate code when needed. The current best-effort import checked the 215 brand keys that already had an IATA candidate in Wikidata and added only exact company-name/code matches. The public search does not provide an ICAO designator or stable source-record ID; new brand-level rows therefore leave `icao` and `sourceId` blank. Other brand keys were not searched in this pass and are not assumed to lack IATA codes.

## ADS-B.lol historical data

| Property | Details |
|---|---|
| Publisher | ADS-B.lol community receiver network |
| Purpose | Historical traces for the Passport catalog |
| Historical archives | [Historical data documentation](https://www.adsb.lol/docs/open-data/historical); [2026 release repository](https://github.com/adsblol/globe_history_2026) |
| Access information | [Free API and feeder access](https://www.adsb.lol/docs/open-data/free-adsb-api) |
| Historical trace fields used | Per-aircraft/day traces with aircraft `hex`, optional `flight` value, and per-point timestamps and latitude/longitude |
| License | ODbL 1.0, according to the provider's [privacy and license page](https://www.adsb.lol/docs/privacy-license) |
| Cost | Expected to be free while the project remains non-commercial; subject to provider terms and API limits |
| Status | One-day 2026-12-29 airline-candidate pilot compiled; not yet integrated as a production source |

Passport uses historical archives for observed tracks. The 2026 repository contains daily global archives, not U.S.-only extracts, so a U.S. airline-candidate build must filter positions against U.S. geography. The historical `flight` value may be a callsign, flight name, or aircraft registration; do not assume it reliably identifies an airline or flight number. ADS-B.lol does not provide dependable airport codes, so Passport will infer endpoints from position coordinates and its airport reference database. Confirm current access, limits, and terms with the provider before integration. Basic API access does not require network contribution.

## BTS Reporting Carrier On-Time Performance

| Property | Details |
|---|---|
| Publisher | U.S. Department of Transportation, Bureau of Transportation Statistics (BTS) |
| Purpose | Historical flight metadata for the Passport catalog |
| Data reference | [Reporting Carrier On-Time Performance field descriptions](https://www.transtats.bts.gov/Fields.asp?gnoyr_VQ=FGJ) |
| Data used | Flight date, reporting carrier and flight number, origin, destination, aircraft tail number, and actual departure/arrival times when available; BTS actual times are airport-local `hhmm` |
| Limitations | No flown track or aircraft hex; covers reporting carriers' scheduled U.S. domestic passenger service, not all aviation. The dataset includes delayed, cancelled, and diverted records. |
| Status | Planned Passport historical input; not yet integrated |

Use BTS to supply airline and airport-pair information that can be associated with an ADS-B trace when the evidence supports a same-flight match. Preserve BTS airport codes as source-coded values in the airport lookup.

## Source maintenance

- Check the FAA download page and current layout documentation before changing the ingestion schema; archive contents and field layouts can change.
- For historical Passport builds, retain the effective NASR cycle and original archive used to resolve each period's airport and route references.
- Record the retrieval date and preserve original archive and member filenames with ingested data so records can be traced to a release.
- Add each newly adopted Passport source here with its publisher, canonical URL, data format, refresh cadence, role, and expected cost.
