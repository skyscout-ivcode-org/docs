# Airport Reference Database

The table maps each Airport Reference Database value to its exact source field. The cross-source join key is `icaoCode`; no other value is used to join NASR to OurAirports.

`isKey` is **Yes** only for the shared ICAO key. All other rows are **No** for cross-source joining. Compare ICAO values after trimming surrounding whitespace and case-folding, but retain the raw values.

The NASR mapping was checked against the cycle effective December 24, 2026. FAA NASR publishes APT CSV files on its subscription cycle; OurAirports publishes `airports.csv` nightly. Keep NASR `EFF_DATE` and the OurAirports retrieval timestamp/file identity with their respective source records.

| Passport value | NASR value | OurAirports value | isKey |
|---|---|---|---|
| `icaoCode` | `APT_BASE.csv.ICAO_ID` | `airports.csv.icao_code` | **Yes — only cross-source join key.** Join equal, nonblank values; require one row per value in each source and send duplicates to review. Coordinate comparison is quality control, not a join condition. |
| `name` | `APT_BASE.csv.ARPT_NAME` | `airports.csv.name` | **No** — NASR is canonical for a linked U.S. facility. Keep the OurAirports value as alternate name after the ICAO join. |
| `faaLocationId` | `APT_BASE.csv.ARPT_ID` | — | **No** — NASR only; keep in its own code namespace. |
| `iataCode` | — | `airports.csv.iata_code` | **No** — OurAirports only; include after an ICAO match. Do not infer it from another code. |
| `codeAliases` | `APT_BASE.csv.ARPT_ID`, `APT_BASE.csv.ICAO_ID` | `airports.csv.ident`, `gps_code`, `local_code` | **No** — retain source and code-system labels for each alias. Do not use an alias as a cross-source key. |
| `latitude` | `APT_BASE.csv.LAT_DECIMAL` | `airports.csv.latitude_deg` | **No** — NASR supplies the canonical value for a linked U.S. facility. OurAirports coordinates may be compared for quality control but do not replace or fill the NASR value. |
| `longitude` | `APT_BASE.csv.LONG_DECIMAL` | `airports.csv.longitude_deg` | **No** — NASR supplies the canonical value for a linked U.S. facility. OurAirports coordinates may be compared for quality control but do not replace or fill the NASR value. |
| `facilityStatus` | `APT_BASE.csv.ARPT_STATUS` | `airports.csv.type` may contain `closed_airport` | **No** — keep all status values and records in the database. NASR codes are `O` (operational), `CI` (closed indefinitely), and `CP` (closed permanently). When generating the published file, use the latest NASR cycle and include only records with status `O`; keep OurAirports status as source-specific metadata. |
| Coordinate provenance | `APT_BASE.csv.ARPT_PSN_SOURCE`, `APT_BASE.csv.POSITION_SRC_DATE` | — | **No** — retain the NASR position source and its date with the coordinates. |
| `sourceReferences` | `APT_BASE.csv.SITE_NO` + `APT_BASE.csv.SITE_TYPE_CODE` | `airports.csv.id` | **No** — retain source-local row references; do not create a Passport airport ID. |
| `nasrEffectiveDate` | `APT_BASE.csv.EFF_DATE` | — | **No** — NASR cycle effective date used to resolve each flight date; it is not an airport opening or closing date. |
| `ourAirportsSnapshot` | — | Retrieval timestamp + downloaded `airports.csv` file identity | **No** — identifies the OurAirports input captured for the build; it is not a per-airport effective date. |

## Primary key and lookup indexes

The primary key identifies stored rows. The lookup indexes support queries after the one-table database has been built. Keep one row per NASR facility per cycle so records can be resolved using the NASR cycle effective on each flight date.

- **Primary key:** `(faaLocationId, nasrEffectiveDate)`. `faaLocationId` is the Passport value sourced from `APT_BASE.csv.ARPT_ID`; `nasrEffectiveDate` comes from `APT_BASE.csv.EFF_DATE`. This identifies a NASR facility in a specific cycle without creating an internal airport ID.
- **ICAO lookup:** non-unique index on `(icaoCode, nasrEffectiveDate)` for cross-source joins and cycle-aware queries. Check for duplicate nonblank ICAO values within a cycle rather than silently selecting one.
- **IATA lookup:** non-unique index on `iataCode` for queries whose input code system is IATA.
- **Endpoint proximity lookup:** spatial index on the point formed from `longitude` and `latitude`, if supported by the selected H2 version. Otherwise use a latitude/longitude bounding-box prefilter followed by exact distance calculation.

The primary key also supports lookups by `faaLocationId`, so no separate FAA-location index is needed. Do not index `facilityStatus` by itself by default: it has few values, and file generation scans the latest cycle and keeps status `O`. `codeAliases` is not indexed as a whole; add indexes on specific alias values only if a query requires them and the one-table representation supports those lookups. Validate indexes with representative query plans after the query shapes are implemented.

## Source documentation

- [FAA NASR subscription and cycle archives](https://www.faa.gov/air_traffic/flight_info/aeronav/aero_data/NASR_Subscription)
- [December 24, 2026 NASR cycle details](https://www.faa.gov/air_traffic/flight_info/aeronav/aero_data/NASR_Subscription/2026-12-24)
- [NASR APT CSV files and data layout](https://nfdc.faa.gov/webContent/28DaySub/extra/24_Dec_2026_APT_CSV.zip)
- [FAA APT legacy field layout](https://nfdc.faa.gov/webContent/28DaySub/2026-12-24/Layout_Data/apt_rf.txt)
- [OurAirports downloads](https://ourairports.com/data/) and [data dictionary](https://ourairports.com/help/data-dictionary.html)
