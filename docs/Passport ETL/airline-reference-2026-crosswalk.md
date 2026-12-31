# 2026 Airline Crosswalk

This is a provisional crosswalk between carrier identities in BTS Reporting Carrier On-Time Performance records and candidate Wikidata airline items. It was compiled from BTS's January–October 2026 monthly archives and a Wikidata lookup performed on December 30, 2026. IATA and ICAO designators are shown in separate columns because they are different code systems.

The monthly BTS files do not include carrier names. Names below are Wikidata labels. The candidate QIDs are not approved crosswalk entries; review each mapping before using it for runtime joins. The list includes only BTS carrier identities observed in these files, not a complete airline roster.

| `btsDotCarrierId` | `btsReportingCarrierCode` | `btsIataCode` | Candidate `wikidataQid` | Wikidata label | `icaoCode` (Wikidata P230) | Months observed | Review note |
|---:|---|---|---|---|---|---|---|
| 19393 | `WN` | `WN` | [Q503308](https://www.wikidata.org/wiki/Q503308) | Southwest Airlines | `SWA` | Jan–Oct | BTS IATA `WN` and Wikidata ICAO `SWA` identify the same candidate airline; Wikidata P229 is also `WN`. |
| 19790 | `DL` | `DL` | [Q188920](https://www.wikidata.org/wiki/Q188920) | Delta Air Lines | `DAL` | Jan–Oct | Wikidata also has other items with the reused `DL` code; use the BTS DOT ID to select the carrier candidate. |
| 19805 | `AA` | `AA` | [Q32396](https://www.wikidata.org/wiki/Q32396) | American Airlines | `AAL` | Jan–Oct | Wikidata P229=`AA`. |
| 19930 | `AS` | `AS` | [Q822614](https://www.wikidata.org/wiki/Q822614) | Alaska Airlines | `ASA` | Jan–Oct | Wikidata P229=`AS`. |
| 19977 | `UA` | `UA` | [Q174769](https://www.wikidata.org/wiki/Q174769) | United Airlines | `UAL` | Jan–Oct | Wikidata also has other items with the reused `UA` code; use the BTS DOT ID to select the carrier candidate. |
| 20304 | `OO` | `OO` | [Q773662](https://www.wikidata.org/wiki/Q773662) | SkyWest Airlines | `SKW` | Jan–Oct | Wikidata P229=`OO`. |
| 20368 | `G4` | `G4` | [Q1319601](https://www.wikidata.org/wiki/Q1319601) | Allegiant Air | `AAY` | Jan–Oct | Wikidata also has another item with the reused `G4` code; use the BTS DOT ID to select the carrier candidate. |
| 20397 | `OH` | `OH` | [Q1536988](https://www.wikidata.org/wiki/Q1536988) | PSA Airlines | `JIA` | Jan–Oct | Wikidata P229=`OH` appears on the historical Comair item [Q1113243](https://www.wikidata.org/wiki/Q1113243), not PSA. Review this mapping explicitly. |
| 20398 | `MQ` | `MQ` | [Q371306](https://www.wikidata.org/wiki/Q371306) | Envoy Air | `ENY` | Jan–Oct | Wikidata also has other items with the reused `MQ` code; use the BTS DOT ID to select the carrier candidate. |
| 20409 | `B6` | `B6` | [Q161086](https://www.wikidata.org/wiki/Q161086) | JetBlue Airways | `JBU` | Jan–Oct | Wikidata P229=`B6`. |
| 20416 | `NK` | `NK` | [Q1190598](https://www.wikidata.org/wiki/Q1190598) | Spirit Airlines | `NKS` | Jan–May | No `NK` records were present in the June–October archives. Do not infer an airline effective end date from absence in this input. |
| 20436 | `F9` | `F9` | [Q1139541](https://www.wikidata.org/wiki/Q1139541) | Frontier Airlines | `FFT` | Jan–Oct | Wikidata P229=`F9`. |
| 20452 | `YX` | `YX` | [Q1669658](https://www.wikidata.org/wiki/Q1669658) | Republic Airways | `RPA` | Jan–Oct | Wikidata also has another item with the reused `YX` code; use the BTS DOT ID to select the carrier candidate. |

For each approved mapping, materialize `btsDotCarrierId` → `wikidataQid` in the crosswalk. Keep the BTS IATA code and Wikidata ICAO code in separate fields. Do not resolve `OH` from P229 alone, and do not choose among reused IATA values without checking the BTS carrier ID and airline identity.

## Sources

### BTS records

The BTS monthly archives contain the observed carrier IDs and codes used above. Each archive includes a `readme.html` with the record layout and field definitions.

- [January 2026 archive](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_1.zip)
- [February 2026 archive](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_2.zip)
- [March 2026 archive](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_3.zip)
- [April 2026 archive](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_4.zip)
- [May 2026 archive](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_5.zip)
- [June 2026 archive](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_6.zip)
- [July 2026 archive](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_7.zip)
- [August 2026 archive](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_8.zip)
- [September 2026 archive](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_9.zip)
- [October 2026 archive](https://transtats.bts.gov/PREZIP/On_Time_Reporting_Carrier_On_Time_Performance_1987_present_2026_10.zip)
- [BTS Reporting Carrier On-Time Performance field descriptions](https://www.transtats.bts.gov/Fields.asp?gnoyr_VQ=FGJ)

The relevant BTS fields are `DOT_ID_Reporting_Airline`, `Reporting_Airline`, `IATA_CODE_Reporting_Airline`, and `FlightDate`. BTS defines the DOT ID as identifying a unique carrier under the same DOT certificate and notes that IATA codes can be reused over time.

### Wikidata items and designator properties

Candidate labels and designators were obtained from the linked Wikidata item pages above. The properties are documented at:

- [IATA airline designator (P229)](https://www.wikidata.org/wiki/Property:P229)
- [ICAO airline designator (P230)](https://www.wikidata.org/wiki/Property:P230)
