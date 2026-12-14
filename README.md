# pdf.js: a glyph that carries a letter and a directional mark loses the letter

A one-place patch for pdf.js 4.10.38, the measurement that found it, and a test that proves it.

## The bug

An Arabic CV exported from our engine draws a standalone waw between two Latin runs: `Orange Egypt و Vodafone`.
In the PDF that waw is a single glyph whose ToUnicode mapping is two characters, `U+0648` (waw) followed by
`U+2066` (left-to-right isolate). `page.getOperatorList()` contains the glyph; `page.getTextContent()` does not,
so the letter never reaches any text extraction.

pdf.js classifies every glyph with `getCharUnicodeCategory`, whose format-mark test is
`^(\s)|(\p{Mn})|(\p{Cf})$`. The third alternative is anchored at the **end** of the string, so a glyph that maps
to "letter + isolate" counts as a format mark, and `getTextContent` skips the whole glyph, letter included.
Upstream files: `src/core/unicode.js` (`SpecialCharRegExp`) and `src/core/evaluator.js` (`getTextContent`, the
`isInvisibleFormatMark` branch).

## The patch

`patch/0001-evaluator-keep-letters-with-format-marks.patch`, against `mozilla/pdf.js` v4.10.38. A glyph whose text
is longer than one character keeps its letters: the format characters are removed from it, and only a glyph that is
left empty is skipped.

There is a second half, and measuring found it. A glyph that is nothing but a format mark must not be skipped
either: skipping it also skips its cursor advance, so the next glyph starts further from the last drawn position
than pdf.js allows, pdf.js decides that glyph is "not in page", and drops that one too. With the first half alone
the fixture recovered 1 of its 6 waws; with both, all 6.

`apply.mjs` applies the same change to a built `pdf.worker.min.mjs`, because that built artifact is what a browser
runs. It reads the glyph variable and the category variable out of the bundle, so it works on the minified and the
unminified builds.

## Measured, page 1 of `test/fixture-ar-waw.pdf`

| | upstream 4.10.38 | patched |
|---|---|---|
| characters in the text layer | 612 | **618** |
| standalone waws | 0 | **6** |
| summary keeps `C++ و SQL و CRM` | no | **yes** |

poppler's `pdftotext` reads 621 characters on the same page, so the file always carried the letters and the loss
was the extractor's.

## Use it

    npm install
    npm test        # prints the numbers above, exits 1 if the patch stops recovering the letters

    node apply.mjs node_modules/pdfjs-dist/build/pdf.worker.min.mjs patched.worker.mjs

Then point `pdfjs.GlobalWorkerOptions.workerSrc` at `patched.worker.mjs`. Only the worker needs patching: the
dropping happens inside the worker's text-content layer.

## License

The patch modifies pdf.js, Copyright 2012 Mozilla Foundation, distributed under the Apache License 2.0. The patch
is offered under the same license. This repository is not affiliated with or endorsed by Mozilla.
