# PlaneSpotters.net aircraft photo data

This page records the current findings and constraints for using PlaneSpotters.net aircraft photos in SkyScout. The source remains a candidate; this is not an implemented integration. See [Data sources](data-sources.md) for the other planned providers.

## Aircraft lookup

The public photo endpoint used by existing clients is:

```text
GET https://api.planespotters.net/pub/photos/hex/{hex}
```

The `{hex}` value is the aircraft's Mode S/ICAO 24-bit address. The response is JSON with a `photos` array. A tested lookup returned one photo entry with an ID, thumbnail URLs and dimensions, a photo-page link, and photographer credit. Existing clients commonly select `photos[0]`.

No public API reference describes pagination or a way to request all images for a hex. A test with `limit`, `page`, and `per_page` query parameters did not return additional entries for the aircraft tested. Treat this as a single-photo lookup unless PlaneSpotters.net confirms otherwise.

The website's pages have been observed to return HTML and JavaScript rather than JSON. A server-rendered aircraft or photo page might expose additional gallery links, but the available pages, pagination, stability, and permission to collect or reuse those links have not been verified. Do not treat website HTML as an approved substitute for API access; confirm the site's terms with PlaneSpotters.net first.

## Returned photo fields

Fields observed in the API response include:

- `id`: PlaneSpotters photo identifier
- `thumbnail.src` and `thumbnail.size`: thumbnail URL and dimensions
- `thumbnail_large.src` and `thumbnail_large.size`: larger preview URL and dimensions, when returned
- `link`: the PlaneSpotters photo page
- `photographer`: photographer credit

The endpoint's full schema and guarantees are not publicly documented. Do not assume every field is present.

The returned `link` opens the PlaneSpotters page for that photo. That page also shows the aircraft's photo roster, so users can browse its other photos there even though the API lookup currently returns one photo.

## Access and display requirements

The [official Photo API page](https://www.planespotters.net/photo/api) says Photo API access is temporarily unavailable to new users. It is a terms page, not an endpoint reference.

When access is available:

- Browser API requests must include a valid `Origin` or `Referer`.
- Non-browser requests, including requests from the SkyScout server, must send a descriptive `User-Agent` identifying the app and containing a contact URL or email. For example: `User-Agent: SkyScout/1.0 (+https://your-domain.example/contact)`. Replace the example domain with a real contact page. Bare HTTP-library defaults are rejected.
- Display the photographer's name visibly beside each image and link the image to the exact `link` URL returned by the API.
- Use returned URLs unchanged. The client displaying an image must fetch it directly from PlaneSpotters.net; do not proxy, rewrite, re-host, or persist image binaries.
- API JSON responses may be cached for up to 24 hours. Do not retain response data longer.
- Do not use the photos or metadata to build, evaluate, or train AI/ML datasets.

These are conditions from the provider's [Photo API Terms of Use](https://www.planespotters.net/photo/api), not a blanket image license. Confirm new-user access, all-photo availability, and any proposed website-page collection with the provider before integration.

## Project handling

If approved for SkyScout, associate each result with the queried hex and preserve the returned photo ID, thumbnail URL(s), photo-page link, and photographer credit. Any cached API response must expire within the provider's 24-hour limit. The current endpoint evidence supports only a single returned photo; it does not establish access to an aircraft's complete photo history.
