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

Use NASR as the primary U.S. airport reference for FAA Location Identifiers and ICAO identifiers, and for aeronautical data needed to resolve FAA route references. For historical aggregation, select the archived snapshot whose effective cycle applies to each flight date, including the snapshot already effective at the start of the period, and retain its effective date with the lookup. These NASR files are reference snapshots, not flight-history data; BTS and ADS-B.lol provide flight records and tracks. Do not treat the FAA Location Identifier as an IATA code merely because the values often coincide.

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
| Status | Planned Passport lookup seed; retain item IDs and snapshots and manually review unresolved or conflicting codes |

## ADS-B.lol historical data

| Property | Details |
|---|---|
| Publisher | ADS-B.lol community receiver network |
| Purpose | Historical traces for the Passport catalog |
| Historical archives | [Historical data documentation](https://www.adsb.lol/docs/open-data/historical) |
| Access information | [Free API and feeder access](https://www.adsb.lol/docs/open-data/free-adsb-api) |
| Historical trace fields used | Per-aircraft/day traces with aircraft `hex`, optional `flight` value, and per-point timestamps and latitude/longitude |
| License | ODbL 1.0, according to the provider's [privacy and license page](https://www.adsb.lol/docs/privacy-license) |
| Cost | Expected to be free while the project remains non-commercial; subject to provider terms and API limits |
| Status | Planned; not yet integrated |

Passport uses historical archives for observed tracks. The historical `flight` value may be a callsign, flight name, or aircraft registration; do not assume it reliably identifies an airline or flight number. ADS-B.lol does not provide dependable airport codes, so Passport will infer endpoints from position coordinates and its airport reference database. Confirm current access, limits, and terms with the provider before integration. Basic API access does not require network contribution.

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
