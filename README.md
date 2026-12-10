# The Physician’s Archive · 1909
A historical medical archive with a searchable public reader and a separate offline pilot package.

## Open
- **Single-file preview:** open `Physicians-Archive-Preview.html` in a desktop browser. It includes the full raw OCR, catalog, selected page images, bookmarks and notebook. If an iPhone file preview does not run local JavaScript, use the desktop launcher.
- **Full desktop pilot:** unzip the complete pilot package, then run `python3 launch.py` from its folder (on Windows: `py launch.py`). Python listens only on your machine. This opens the full reader, with all 808 original scan pages and the entire OCR. The archive does not require internet at runtime. Selecting “Source record” is the only deliberate outbound reader action.
- **Source-only copy:** run `npm ci && npm run build` to rebuild the shell. Run `sh scripts/fetch_pilot.sh` and `python3 -m pip install PyMuPDF` to restore the original locally and rebuild data via `npm run ingest` (also needs Poppler’s pdftotext). Copy `collection/king-1858/original.pdf` to `dist/collection/king-1858/original.pdf` before starting the launcher. Do **not** copy the master PDF into a future GitHub Pages build by default.
- Run `npm run build && npm test` for integrity checks. `scripts/portable.py` builds the standalone desktop preview from the static build.

## What is real
- John King, *The American Family Physician; or, Domestic Guide to Health* (Cincinnati: Longley Brothers, 1858). Internet Archive identifier `americanfamilyph00king`; University of Connecticut Libraries. The original scan is preserved byte for byte. Its title leaf is scan 5, and the index is present near the end.
- 808 PDF pages accounted for; existing OCR extracted page by page without correction. Scan position is the citation key. Printed-page mapping and OCR proofing are not complete.
- All 63 requested titles are preserved in the intake CSV. The initial one-book pilot acquired B009; see the reading batches below for the current public collection. Catalog leads and OCR are not reviewed subject articles. No clinical claims have been extracted into the article layer.
- Category images display only illustration regions of the supplied design reference as a temporary asset sheet. The hero is separate, without baked-in text. Navigation and all visible copy are real HTML.

## Work order
1. **Archivist:** reconcile each requested work and edition, including year, title leaf, volumes, source and reuse status. The original request is never overwritten. Begin in `data/reconciliation.csv`; keep an edition-level checkpoint for each verified acquisition.
2. **Digitization/data:** retain originals and hashes, import page-level OCR and index positions, manually confirm printed-page correspondence and special leaves. SQLite is the master; the browser receives exported static JSON. Preserve the uncorrected OCR and record corrections separately.
3. **Historical indexing/citation QA:** add subject, botanicals and preparation indexes only after passages have source-page IDs and have been checked. Keep conflicting accounts separately attributed. Begin with a short verified batch before wider extraction.
4. **Art/app:** replace provisional art regions with independently sourced plates; retain the approved green, gold and parchment styling. Add chapter/printed-page navigation and reviewed reference entries. Finish PWA pack installation, persistence and export tests before calling it full-library offline.
5. **Release:** test browser accessibility, iPhone Safari and real offline operation. Keep master scans and packs separate from any future compact Pages shell. The repository tracks the app, source ledger, and starter text shards; original PDFs and generated SQLite stay in offline bundles.

## GitHub Pages

The compiled starter site lives under `docs/`. In Settings → Pages choose “Deploy from a branch”, `main`, and `/docs`. Rebuild it with `PAGES_BASE=/Physicians-Archive/ npm run build -- --outDir docs`, then restore `docs/.nojekyll` if needed.

## Provenance and license
The 1858 work is public domain in the U.S. The scan is credited to University of Connecticut Libraries / Internet Archive. See the [scan record](https://archive.org/details/americanfamilyph00king) and [facsimile rights record](https://commons.wikimedia.org/wiki/File:The_American_family_physician_-_or,_Domestic_guide_to_health_-_for_the_use_of_physicians,_families,_plantations,_ships,_travelers,_etc._(IA_americanfamilyph00king).pdf). PDF.js ships locally under Apache 2.0; license in `public/vendor`. Preserve the supplied reference art’s provenance before any public release.

## Reading batch 01
The Library retains all 63 requested titles, without sending readers to external search pages. Three titles are readable: King's *Family Physician* (1858), *American Eclectic Dispensatory* (1854), and both volumes of Felter and Lloyd's 1905 *King's American Dispensatory*. The 1854 holding is missing its last printed leaf (p. 1391), as documented by the contributing library. Its available pages remain readable; acquisition is not complete for that copy. See `data/edition-ledger.json` for provenance and hashes, and `data/reading-notes.json` for the first nine indexed topics. Compiled OCR packs retain original scan indices, not inferred printed-page numbers.

To rebuild the public test site, run `npm ci` then `sh scripts/build_pages.sh`. For future ingestion, supply the verified originals and their matching OCR files to `scripts/ingest_dispensatories.py`. The full originals are kept out of the Pages tree; source scans included in the app are labeled separately from full OCR.

## Reading batch 02
The public reader now contains five requested works in eight digitized volumes or books. The second batch adds 880 scan pages and eight reading notes: the three volumes of Jacob Bigelow's *American Medical Botany* (title leaves 1817, 1818 and 1820) and R. T. Trall's *New Hydropathic Cook-Book* (1854). It also adds section shortcuts and an illustrated Buckbean note with a link to the original plate in the reader.

Bigelow's first source PDF includes six later scholarly leaves before the historical work. Only the historical portion was imported. Archive reader scan numbers start at the original title leaf; locally loaded source PDFs use a six-page offset for this volume. Source editions, offsets and checksums are in the edition ledger. Run the additive `scripts/ingest_botany_cookery.py` with the original PDFs and matching Internet Archive DjVu OCR XML files as its input directory; dependencies are PyMuPDF and Pillow.

## Original botanical illustrations
Peppermint, narrowleaf purple coneflower, and buckbean use original Archive artwork, kept separate from first-edition facsimiles. Original art serves the illustrated botanical entry; the published source links still open the underlying page in the reader. Plant features for the artwork and identification copy were checked against the [University of Washington Burke Herbarium’s peppermint description](https://burkeherbarium.org/imagecollection/taxon.php?Taxon=Mentha+piperita), the [USDA narrowleaf coneflower plant guide](https://plants.usda.gov/DocumentLibrary/plantguide/pdf/pg_ecan2.pdf), and [Washington Ecology’s buckbean description](https://fortress.wa.gov/ecy/gisresources/lakes/AquaticPlantGuide/descriptions/mentri.html). These are illustrations, not specimen photographs.

## Reader and reference redesign
The Library opens with readable books, while the complete requested bibliography remains under the full book list. Search groups reference cards, book titles, and passages by book. The default reader reflows line breaks and hides obvious page furniture without changing the archival source transcription. A small reading menu holds page jump, contents, bookmarks, edition details, and original text and image options. The 23 pages in `public/data/corrected-pages.json` were re-transcribed against the verified 1858 King and 1854 Trall scans; the two opening pages and King’s preface were checked by sight. This is not a complete proofread of the 5,404 pages.

Reference cards introduce individual symptoms, anatomy, and historical preparation terms and link directly to named passages in the original texts. Anatomy terminology was checked against the [NIDDK digestive-system reference](https://www.niddk.nih.gov/health-information/digestive-diseases/digestive-system-how-it-works) and [NHLBI respiratory-system reference](https://www.nhlbi.nih.gov/health/lungs/respiratory-system); images are period illustrations extracted from the verified Trall copy, not presented as modern anatomy diagrams.
