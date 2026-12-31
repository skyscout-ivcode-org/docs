# Airline Database

This directory contains a high-recall airline reference for Passport. It combines source-published airline records and designators with manual curation that links records to the brand-level `airlineKey` used by the project.

## What the files represent

- `known-airlines.csv` maps each `airlineKey` to a display brand. The key is a brand roll-up, not a legal-entity identifier.
- `known-airline-codes.csv` preserves source-specific airline names, IATA and ICAO designators, source names, source IDs, and their linked `airlineKey`. Multiple records can link to one brand; codes are not assumed to be unique or valid for every historical date.
- A dated subdirectory is a version of the reference. The current version is [`2026-12-30`](2026-12-30/); its source links and brand-roll-up research are included there.

## How the reference is built

The database is not generated from one complete, authoritative airline list. It brings together:

- **Wikidata** records and their IATA/ICAO designators as an open, broad-coverage seed. Wikidata is community-maintained, so its values are candidates rather than guaranteed current assignments.
- **FAA JO 7340.2P** U.S. operator designators, which provide an official source for many three-letter ICAO designators but do not provide IATA airline codes or a complete global airline roster.
- **IATA's public code search** for direct IATA-code checks. The current version adds brand-level rows only for exact name/code matches found during the documented lookup pass. The public search is interactive and limited; it was not used to exhaustively query every brand.
- **Manual research and review** to normalize display names, identify source records that represent the same passenger-facing brand, and leave uncertain mappings separate. Shared ownership, similar names, or a code match alone do not prove that records belong to one brand.

Source attribution and future lookup links are in [`2026-12-30/sources.md`](2026-12-30/sources.md). The decisions and supporting research for brand roll-ups are in [`2026-12-30/brand-rollup-review-2026-12-30.md`](2026-12-30/brand-rollup-review-2026-12-30.md).

## License

The curated database is licensed under [ODbL v1.0](LICENSE.md). Individual third-party contents may have separate terms; see the license notice and source links.

## Limitations

This is a candidate reference, not a complete or fully verified airline roster. The source set includes historical and non-scheduled operators, and some brands have not been individually checked against IATA. The data does not currently encode code validity periods or brand-effective dates; do not infer that a code or roll-up applied to a particular historical flight without date-specific evidence.
