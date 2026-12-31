#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const ICAO_CALLSIGN = /^([A-Z]{3})([0-9][A-Z0-9]{0,4})$/;
const IATA_CALLSIGN = /^([A-Z0-9]{2})([0-9][A-Z0-9]{0,4})$/;
const US_REGISTRATION = /^N[1-9][0-9]{0,4}[A-Z]{0,2}$/;

function usage() {
  console.log(
    "Usage: node scripts/compile_adsb_2026_airline_candidates.js " +
      "--trace-dir <dir> --us-geojson <file> --output-dir <dir>",
  );
}

function parseArgs(argv) {
  const options = {};
  for (let index = 2; index < argv.length; index += 2) {
    const option = argv[index];
    if (option === "--help") {
      usage();
      return null;
    }
    if (!["--trace-dir", "--us-geojson", "--output-dir"].includes(option)) {
      throw new Error("Unknown option: " + option);
    }
    const value = argv[index + 1];
    if (!value || value.startsWith("--")) {
      throw new Error("Missing value for " + option);
    }
    options[option] = value;
  }
  for (const option of ["--trace-dir", "--us-geojson", "--output-dir"]) {
    if (!options[option]) {
      throw new Error("Missing required option: " + option);
    }
  }
  return options;
}

function loadBoundary(filePath) {
  const document = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const features =
    document.type === "FeatureCollection"
      ? document.features
      : [document.type === "Feature" ? document : { geometry: document }];
  if (!Array.isArray(features) || features.length === 0) {
    throw new Error("U.S. boundary GeoJSON contains no features");
  }

  const polygons = [];
  for (const feature of features) {
    const geometry = feature.geometry;
    if (!geometry || !geometry.coordinates) {
      throw new Error("U.S. boundary feature is missing geometry");
    }
    let polygonCoordinates;
    if (geometry.type === "Polygon") {
      polygonCoordinates = [geometry.coordinates];
    } else if (geometry.type === "MultiPolygon") {
      polygonCoordinates = geometry.coordinates;
    } else {
      throw new Error(
        "U.S. boundary GeoJSON must contain only Polygon or MultiPolygon features",
      );
    }

    for (const polygon of polygonCoordinates) {
      const rings = [];
      for (const ring of polygon) {
        if (!Array.isArray(ring) || ring.length < 4) {
          throw new Error("GeoJSON polygon ring has fewer than four points");
        }
        rings.push(
          ring.map((point) => {
            if (
              !Array.isArray(point) ||
              !Number.isFinite(point[0]) ||
              !Number.isFinite(point[1])
            ) {
              throw new Error("GeoJSON contains an invalid coordinate");
            }
            return [point[0], point[1]];
          }),
        );
      }
      if (rings.length > 0) {
        const outer = rings[0];
        polygons.push({
          rings,
          bounds: [
            Math.min(...outer.map((point) => point[0])),
            Math.min(...outer.map((point) => point[1])),
            Math.max(...outer.map((point) => point[0])),
            Math.max(...outer.map((point) => point[1])),
          ],
        });
      }
    }
  }
  if (polygons.length === 0) {
    throw new Error("U.S. boundary GeoJSON contains no polygon coordinates");
  }

  return {
    polygons,
    bounds: [
      Math.min(...polygons.map((polygon) => polygon.bounds[0])),
      Math.min(...polygons.map((polygon) => polygon.bounds[1])),
      Math.max(...polygons.map((polygon) => polygon.bounds[2])),
      Math.max(...polygons.map((polygon) => polygon.bounds[3])),
    ],
  };
}

function pointOnSegment(x, y, start, end) {
  const [x1, y1] = start;
  const [x2, y2] = end;
  const cross = (x - x1) * (y2 - y1) - (y - y1) * (x2 - x1);
  if (Math.abs(cross) > 1e-10) {
    return false;
  }
  return (
    Math.min(x1, x2) - 1e-10 <= x &&
    x <= Math.max(x1, x2) + 1e-10 &&
    Math.min(y1, y2) - 1e-10 <= y &&
    y <= Math.max(y1, y2) + 1e-10
  );
}

function pointInRing(x, y, ring) {
  let inside = false;
  let previous = ring[ring.length - 1];
  for (const current of ring) {
    if (pointOnSegment(x, y, previous, current)) {
      return true;
    }
    const [x1, y1] = previous;
    const [x2, y2] = current;
    if ((y1 > y) !== (y2 > y)) {
      const crossingX = x1 + ((y - y1) * (x2 - x1)) / (y2 - y1);
      if (x < crossingX) {
        inside = !inside;
      }
    }
    previous = current;
  }
  return inside;
}

function pointInUs(longitude, latitude, boundary) {
  const [overallMinX, overallMinY, overallMaxX, overallMaxY] = boundary.bounds;
  if (
    longitude < overallMinX ||
    longitude > overallMaxX ||
    latitude < overallMinY ||
    latitude > overallMaxY
  ) {
    return false;
  }

  for (const polygon of boundary.polygons) {
    const [minX, minY, maxX, maxY] = polygon.bounds;
    if (
      longitude < minX ||
      longitude > maxX ||
      latitude < minY ||
      latitude > maxY ||
      !pointInRing(longitude, latitude, polygon.rings[0])
    ) {
      continue;
    }
    let inHole = false;
    for (let index = 1; index < polygon.rings.length; index += 1) {
      if (pointInRing(longitude, latitude, polygon.rings[index])) {
        inHole = true;
        break;
      }
    }
    if (!inHole) {
      return true;
    }
  }
  return false;
}

function readTrace(filePath) {
  let contents = fs.readFileSync(filePath);
  if (contents[0] === 0x1f && contents[1] === 0x8b) {
    contents = zlib.gunzipSync(contents);
  }
  return JSON.parse(contents.toString("utf8"));
}

function identifyCandidate(flight) {
  const value = flight.toUpperCase();
  if (US_REGISTRATION.test(value)) {
    return ["", ""];
  }
  const icaoMatch = value.match(ICAO_CALLSIGN);
  if (icaoMatch) {
    return [icaoMatch[1], "ICAO-like"];
  }
  const iataMatch = value.match(IATA_CALLSIGN);
  if (iataMatch) {
    return [iataMatch[1], "IATA-like"];
  }
  return ["", ""];
}

function toIsoUtc(timestamp) {
  return new Date(timestamp * 1000).toISOString().replace(".000Z", "Z");
}

function csvCell(value) {
  const text = value === null || value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

function writeCsv(filePath, header, rows) {
  const lines = [header.map(csvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(csvCell).join(","));
  }
  fs.writeFileSync(filePath, lines.join("\r\n") + "\r\n", "utf8");
}

function compileValues(traceDir, boundary) {
  const yearStart = Date.UTC(2026, 0, 1) / 1000;
  const yearEnd = Date.UTC(2027, 0, 1) / 1000;
  const values = new Map();
  const directories = [traceDir];
  let processedFiles = 0;

  while (directories.length > 0) {
    const directory = directories.pop();
    const entries = fs.readdirSync(directory, { withFileTypes: true });
    for (const entry of entries) {
      const filePath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        directories.push(filePath);
        continue;
      }
      if (
        !entry.isFile() ||
        (!entry.name.endsWith(".json.gz") && !entry.name.endsWith(".json"))
      ) {
        continue;
      }

      const data = readTrace(filePath);
      if (
        !data ||
        typeof data !== "object" ||
        !Number.isFinite(data.timestamp) ||
        !Array.isArray(data.trace)
      ) {
        throw new Error("Trace file has an invalid timestamp or trace array: " + filePath);
      }
      const aircraft = String(
        data.icao || entry.name.split(".", 1)[0],
      );
      const relativePath = path.relative(traceDir, filePath).split(path.sep).join("/");
      processedFiles += 1;
      if (processedFiles % 25000 === 0) {
        console.error("Scanned " + processedFiles + " trace files");
      }

      for (const point of data.trace) {
        if (
          !Array.isArray(point) ||
          point.length < 9 ||
          !Number.isFinite(point[0]) ||
          !Number.isFinite(point[1]) ||
          !Number.isFinite(point[2]) ||
          !point[8] ||
          typeof point[8] !== "object" ||
          typeof point[8].flight !== "string"
        ) {
          continue;
        }
        const flight = point[8].flight.trim();
        const normalized = flight.toUpperCase();
        if (!normalized) {
          continue;
        }
        const timestamp = data.timestamp + point[0];
        if (
          timestamp < yearStart ||
          timestamp >= yearEnd ||
          !pointInUs(point[2], point[1], boundary)
        ) {
          continue;
        }

        let record = values.get(normalized);
        if (!record) {
          record = {
            exampleRawFlight: flight,
            aircraft: new Set(),
            positionCount: 0,
            firstSeen: timestamp,
            lastSeen: timestamp,
            firstTraceFile: relativePath,
            lastTraceFile: relativePath,
          };
          values.set(normalized, record);
        }
        record.aircraft.add(aircraft);
        record.positionCount += 1;
        if (timestamp < record.firstSeen) {
          record.firstSeen = timestamp;
          record.firstTraceFile = relativePath;
        }
        if (timestamp > record.lastSeen) {
          record.lastSeen = timestamp;
          record.lastTraceFile = relativePath;
        }
      }
    }
  }

  if (processedFiles === 0) {
    throw new Error("No .json or .json.gz trace files found");
  }
  if (values.size === 0) {
    throw new Error("No 2026 flight values were found inside the supplied U.S. polygons");
  }
  return { values, processedFiles };
}

function writeOutputs(outputDir, values) {
  fs.mkdirSync(outputDir, { recursive: true });
  const rawPath = path.join(outputDir, "adsb_2026_us_flight_values.csv");
  const candidatePath = path.join(
    outputDir,
    "adsb_2026_us_airline_code_candidates.csv",
  );
  const candidateStats = new Map();
  const rawRows = [];

  for (const [flight, record] of [...values.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    const [code, codeSystem] = identifyCandidate(flight);
    rawRows.push([
      flight,
      record.exampleRawFlight,
      code,
      codeSystem,
      record.aircraft.size,
      record.positionCount,
      toIsoUtc(record.firstSeen),
      record.firstTraceFile,
      toIsoUtc(record.lastSeen),
      record.lastTraceFile,
    ]);
    if (!code) {
      continue;
    }
    const key = codeSystem + "\u0000" + code;
    let candidate = candidateStats.get(key);
    if (!candidate) {
      candidate = {
        code,
        codeSystem,
        flights: new Set(),
        aircraft: new Set(),
        positionCount: 0,
      };
      candidateStats.set(key, candidate);
    }
    candidate.flights.add(flight);
    for (const aircraft of record.aircraft) {
      candidate.aircraft.add(aircraft);
    }
    candidate.positionCount += record.positionCount;
  }

  const candidates = [...candidateStats.values()].sort((a, b) =>
    a.codeSystem === b.codeSystem
      ? a.code.localeCompare(b.code)
      : a.codeSystem.localeCompare(b.codeSystem),
  );
  const candidateRows = candidates.map((candidate) => [
    candidate.code,
    candidate.codeSystem,
    candidate.flights.size,
    candidate.aircraft.size,
    candidate.positionCount,
  ]);
  writeCsv(
    rawPath,
    [
      "normalizedFlight",
      "exampleRawFlight",
      "candidateCode",
      "candidateCodeSystem",
      "aircraftCount",
      "positionCount",
      "firstSeenUtc",
      "firstTraceFile",
      "lastSeenUtc",
      "lastTraceFile",
    ],
    rawRows,
  );
  writeCsv(
    candidatePath,
    [
      "candidateCode",
      "candidateCodeSystem",
      "distinctFlightValues",
      "aircraftCount",
      "positionCount",
    ],
    candidateRows,
  );
  return { rawPath, candidatePath, candidateCount: candidates.length };
}

function main() {
  const options = parseArgs(process.argv);
  if (options === null) {
    return;
  }
  const traceDir = path.resolve(options["--trace-dir"]);
  const boundary = loadBoundary(path.resolve(options["--us-geojson"]));
  const outputDir = path.resolve(options["--output-dir"]);
  const result = compileValues(traceDir, boundary);
  const outputs = writeOutputs(outputDir, result.values);
  console.log(
    "Processed " +
      result.processedFiles +
      " trace files; found " +
      result.values.size +
      " distinct flight values and " +
      outputs.candidateCount +
      " code candidates.",
  );
  console.log("Raw values: " + outputs.rawPath);
  console.log("Candidate codes: " + outputs.candidatePath);
  console.log("Candidate prefixes are heuristic and require airline/source review.");
}

try {
  main();
} catch (error) {
  console.error("error: " + error.message);
  process.exitCode = 1;
}
