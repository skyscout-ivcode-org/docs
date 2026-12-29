# SkyScout

SkyScout is a planned, gamified aircraft-spotting application. It helps you discover flights around you and build a personal index of the aircraft, airports, and airlines you have spotted.

## How it works

SkyScout uses your phone's location to show aircraft activity in the area. For example, if you are near Portland International Airport (PDX), you could explore nearby flights and discover:

- **Aircraft models** flying through the area
- **Airports** connected to those flights, including arrivals and departures
- **Airlines** operating the flights

When you spot or find a flight, add it to your history and check off the new aircraft model, airport, or airline in your personal index. Over time, the index becomes a record of what you have discovered, what is still new, and where you have been spotting.

## Data sources

The planned experience combines aircraft registration and airport reference data with live aircraft positions and flight information. See [Data sources](docs/SkyScout%20Service/data-sources.md) for the providers, costs, and current integration plans.

## Architecture

The proposed architecture centers on a single SkyScout server aggregation endpoint, with separate data stores for aircraft, airports, positions, user profiles and historical finds, and cached aircraft image URLs. See [Project architecture](docs/SkyScout%20Service/architecture.md).

The separate historical Passport catalog architecture is documented in [Passport system architecture](docs/Passport%20ETL/passport-architecture.md), with its inputs in [Passport ETL data sources](docs/Passport%20ETL/data-sources.md).

## Project status

SkyScout is in the planning and documentation stage. The architecture and data-source notes describe intended behavior; they are not claims that the application or integrations are already implemented.
