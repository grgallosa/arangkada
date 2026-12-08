# LTO question data

`manifest.json` lists exam/language sets, source paths, counts, and content hashes.
`sets/` contains the question JSON; `images/` contains optimized artwork.

Keep question IDs stable (`<SET>-<part>-<number>`). Choices are A/B/C. Parts and
question counts are flexible. Categories and tags are optional; missing category
means uncategorized. Supported categories: uncategorized, road-signs,
road-markings, traffic-rules, violations, safe-driving, vehicle-care.

Use null image_file until artwork is available. An image file requires
image_width, image_height, and descriptive image_description. Images use paths
relative to images/, e.g. road-signs/warning/traffic-signals-ahead.v1.svg.
Use duplicate_of for repeated questions within a set; cycles are rejected.

From the project root, run `npm run data:revise` after editing content, then
`npm run validate`. Validation tooling and schema are in scripts/ and schemas/.
See the root README for the full image and authoring workflow.
