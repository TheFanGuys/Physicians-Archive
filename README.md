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

## Anatomy atlas, original botanical studies, and reading batch 03
The original digital orientation diagram in Human Anatomy lets readers select circulation, breathing, or digestion, then follow an organ label into a reference card. The eight new cards distinguish modern orientation from the historical text and use named original pages, including Trall’s period anatomical prints. Modern terminology was checked using [NIDDK’s digestive system](https://www.niddk.nih.gov/health-information/digestive-diseases/digestive-system-how-it-works) and [NHLBI’s heart anatomy](https://www.nhlbi.nih.gov/health/heart/anatomy) and [respiratory system](https://www.nhlbi.nih.gov/health/lungs/respiratory-system) references. The atlas diagram is a schematic, not a facsimile.

Original botanical plates were added to Bloodroot, Pipsissewa, and Eastern hemlock. Illustration features were checked against [NC State Extension’s Bloodroot](https://plants.ces.ncsu.edu/plants/sanguinaria-canadensis/common-name/bloodroot/), [the Burke Herbarium’s Pipsissewa](https://burkeherbarium.org/imagecollection/taxon.php?Taxon=Chimaphila+umbellata), and [NC State Extension’s Eastern hemlock](https://plants.ces.ncsu.edu/plants/tsuga-canadensis/) entries. The plant cards compare historic names instead of replacing them in the old books.

Three exact public-domain titles add 1,213 digital pages: John M. Scudder’s *Specific Medication and Specific Medicines* (1870), Countway/Medical Heritage Library; A. T. Still’s *Philosophy of Osteopathy* (1899), Lane Medical Library/Google Books; and Rafinesque’s *Medical Flora* (1828–1830), both volumes in the Missouri Botanical Garden/BHL copy. Source hashes, page counts, and holding sources are recorded in the edition ledger. Run `scripts/ingest_scudder_still_rafinesque.py` with the exact local PDF and matching DjVu OCR XML for each record, and `scripts/merge_atlas_release.py` with the three original artwork PNGs to reproduce derived files.

## Reading batch 04

Six more requested titles are readable in the Archive (seven holdings, counting both Howard volumes). The copies are Thomson (1835, both independently paginated parts), Howard (1832, both volumes), Scudder (1874), McConnell (1899), Thurston (1900), and Just (1903, the English Volume I). The edition ledger records the contributing libraries, original checksums, scanned title leaves, and the English volume limitation for Just. This adds 3,028 page-aligned transcriptions and brings the public Library to 14 of 63 titles and 9,645 pages.

The editorial batch adds 16 cards and deepens 12 existing cards with comparisons to the new sources. The reference index now has 134 entries. Sections in the reader’s menu provide direct links to the Narrative and main Guide in Thomson and between Howard’s two volumes. The transcriptions are searchable, not uniformly proofread. The nerve cell card embeds a verified historical plate from Thurston.

To reproduce this batch, pass the downloaded IA PDF, DjVu XML, and metadata JSON files to `scripts/ingest_verified_readers.py <directory> data/verified-reading-batch-04.json`; then run `python scripts/merge_batch_04_notes.py` and `sh scripts/build_pages.sh`.

## Reading batch 05

Ten more requested titles are readable: Beard (1869), Scudder (1883 and 1891), Webster (1893), Fyfe (1909), Coxe (1831), Munde (1857), Peebles (1884), and both distinct Kneipp works (1893 and 1894). This adds 6,230 searchable digital pages and brings the Library to 24 of 63 requested titles and 15,875 pages. Selected source leaves, edition notes, content jumps, and the edition ledger distinguish each printing. Original scans were checked for dates where the OCR misread Roman numerals or the imprint.

Ten editorial cards were added and seven existing cards extended. The 144-entry reference collection links within the reader. The brief definition in the scarlet fever entry was checked against the CDC's clinical guidance: https://www.cdc.gov/group-a-strep/hcp/clinical-guidance/scarlet-fever.html. Historical books and claims are indexed separately from editorial explanations.

Rebuild with `python scripts/ingest_verified_readers.py <directory> data/verified-reading-batch-05.json`, `python scripts/merge_batch_05_notes.py`, and `sh scripts/build_pages.sh`.

## Reading batch 09

All 63 requested catalog rows now open text in the Archive. Of those, 52 are in the verified reading collection and 11 have incomplete copies or different editions. The archive has 35,239 digitized pages and 184 source-linked reference cards. Eight new holdings add 4,145 pages. The requested bibliography stays unchanged; the alternate imprints are labeled in the catalog and reader.

This batch includes the surviving pages of Thornton's 1810 herbal; Culpeper's 1826 Manchester edition (not the separate Taunton edition); the General and Special Therapeutics portion of Jones and Scudder's 1874 edition; the 1889 Goss; Ellingwood's 1905 fifth edition; Locke and Felter's 1895 Syllabus; Kneipp's 1896 English translation of My Will; and Purinton's 1906 printing. The scanned title and copyright leaves are available in the appropriate reader entries. Transcriptions are searchable, not fully proofread.

To reproduce the batch with the original public-domain PDFs, matching DjVu OCR XML files, and Internet Archive metadata, run `python scripts/ingest_verified_readers.py <directory> data/verified-reading-batch-09.json`, `python scripts/merge_batch_09_notes.py`, and `sh scripts/build_pages.sh`.

### Browsing and taking books offline

- **Library** opens seven subject rooms. Each catalog title has one home; publication date remains available under **Timeline**.
- Each readable volume has **Download EPUB** (an offline, reflowable book with page anchors and contents) and **Text**. Downloads are produced directly in the browser from the Archive's existing edition text, with source and edition information. Neither export is a scan or a substitute for a missing leaf.
- The **Encyclopedia** opens to subject departments; the A–Z index supports letter filtering and pagination. **Book contents** searches the verified headings and opens the exact digital page.
- **Book text** searches every available transcribed page across all volumes, independently of the cards and headings. It also searches the original transcription where a corrected page is supplied. Blank and illustration-only leaves remain in their original positions. An incomplete copy or imperfect OCR cannot supply text that is not available.
