# Data sources

This document tracks external data sources used or planned for the live SkyScout service. Passport historical inputs and reference sources are documented in [Passport ETL data sources](../Passport%20ETL/data-sources.md).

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

The service uses FAA registration data to populate Aircraft Data, keyed by Mode S Code Hex. `MASTER.txt` and `DEREG.txt` provide registration records and lifecycle/status information; `ACFTREF.txt` and `ENGINE.txt` provide aircraft and engine reference data. The download page is the FAA's release information and the layout PDF documents the file structure; neither is a separate aircraft dataset.

### Files used

- `MASTER.txt` provides the master registration records and aircraft identifiers.
- `ACFTREF.txt` provides aircraft manufacturer, model, and series reference data used to resolve the aircraft model.
- `DEREG.txt` provides deregistration and lifecycle/status records for aircraft.
- `ENGINE.txt` provides engine manufacturer and model reference data for engine enrichment.

Other files may be present in the archive, including `DOCINDEX.txt`, `RESERVED.txt`, and `DEALER.txt`. They describe document indexes, reserved N-numbers, and dealer-certificate applications, respectively; they are not aircraft registration tables for the core aircraft output.

For joins, parsing rules, field meanings, and notes about the other archive members, see [FAA aircraft registry source files](faa-registry-source-files.md).

## FAA Airport Data and Information Portal (ADIP)

| Property | Details |
|---|---|
| Publisher | Federal Aviation Administration (FAA) |
| Purpose | Candidate source for live-system airport reference information; not the Passport airport-code lookup |
| Portal | [FAA Airport Data and Information Portal](https://adip.faa.gov/agis/public/#/public) |
| Dataset and format | Not yet selected; confirm the needed airport fields and available export format |
| Cost | Free; this is public FAA information |
| Status | Candidate; identify and validate the specific data product before integration |

The specific ADIP product, fields, and access method still need to be confirmed for live-system use.

## ADS-B.lol

| Property | Details |
|---|---|
| Publisher | ADS-B.lol community receiver network |
| Purpose | Live aircraft positions for SkyScout |
| API | [ADS-B.lol API](https://api.adsb.lol) |
| API documentation | [Open-data API reference](https://www.adsb.lol/docs/open-data/api) |
| Access information | [Free API and feeder access](https://www.adsb.lol/docs/open-data/free-adsb-api) |
| Live data used | Aircraft positions, identity, and observation time from the live API |
| License | ODbL 1.0, according to the provider's [privacy and license page](https://www.adsb.lol/docs/privacy-license) |
| Cost | Expected to be free while the project remains non-commercial; subject to provider terms and API limits |
| Status | Planned; not yet integrated |

SkyScout uses the live API for aircraft positioning. Positions remain distinct from flight information and are associated with aircraft only when a reliable identifier is available; do not infer a match from a callsign alone. ADS-B.lol documents a keyless tier of 500 requests per day; an eligible feeder key provides higher quotas and access to the raw `re-api`. Basic API access does not require network contribution. Confirm current eligibility, limits, and terms with the provider before integration.

## AeroDataBox

| Property | Details |
|---|---|
| Publisher | AeroDataBox |
| Purpose | Flight information, including arrivals, departures, flight status, and schedules |
| Website | [AeroDataBox](https://aerodatabox.com/) |
| API | [AeroDataBox API](https://aerodatabox.com/api) |
| API documentation | [API documentation](https://aerodatabox.com/doc) |
| Interface | REST API and PUSH API |
| Cost | Budget estimate: about $20/month for an account; receiver contributions may earn API credits and offset usage. Confirm current pricing and credit terms |
| Status | Planned; not yet integrated |

Use AeroDataBox for the live service's planned flight-information needs, such as arrivals and departures. Confirm the appropriate API plan, limits, and terms before integration.

## PlaneSpotters.net

| Property | Details |
|---|---|
| Publisher | PlaneSpotters.net and individual photo contributors |
| Purpose | Aircraft photographs associated with aircraft, searchable by Mode S hex |
| Website | [PlaneSpotters.net](https://www.planespotters.net/) |
| Lookup endpoint | `GET https://api.planespotters.net/pub/photos/hex/{hex}` |
| API documentation | [Photo API and terms of use](https://www.planespotters.net/photo/api) |
| Response | JSON with a `photos` array. The hex endpoint returned one photo in a test; `limit`, `page`, and `per_page` query parameters did not return more. No all-images or pagination option is documented |
| Access note | The provider says Photo API access is temporarily unavailable to new users. Non-browser requests must use a descriptive `User-Agent` with a contact URL or email; see the [API terms](https://www.planespotters.net/photo/api) |
| Usage terms | Follow the provider's [Photo API terms of use](https://www.planespotters.net/photo/api); they do not state a blanket image license |
| Cost | Unknown |
| Status | Candidate; confirm API access and all-images support with the provider before integration |

See [PlaneSpotters.net aircraft photo data](planespotters-data.md) for the endpoint behavior, observed response fields, and provider display and caching requirements.

## Source maintenance

- Check the FAA download page and current layout documentation before changing the ingestion schema; archive contents and field layouts can change.
- Record the retrieval date and preserve the original archive and member filenames with ingested data so records can be traced to a release.
- Add each newly adopted SkyScout service source here with its publisher, canonical URL, data format, refresh cadence, role, and expected cost.
