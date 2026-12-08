# Changelog

User-visible changes to CompareCode. Each release is dated when it reaches `main`, in UTC. Changes released before this changelog started are in the Git history and pull requests.

Add entries under "Unreleased" in the same commit as the change. Use the categories Added, Changed, Fixed, Removed, and Security in this order, and start each entry with its area, for example `- **Image compare:** Zoom in every comparison mode.` `npm run changelog:check` validates the structure, and the [changelog guide](docs/changelog.md) has the full rules.

## Unreleased

## 2026-12-08

### Added

- **Markdown:** Format JSON or XML in complete selected lines, the current code block or the current line, preserving surrounding Markdown and supporting undo. Advanced JSON adds indentation choices, minification and key sorting. Content that cannot be formatted stays unchanged with a neutral notice.

### Changed

- **Text compare:** Content that cannot be formatted stays unchanged with a neutral notice instead of a technical parser error.

- **Text compare:** XML formatting accepts recognizable markup with doubled attribute quotes, multiple roots or missing closing tags, preserving original content without repairing it or expanding entities.

### Fixed

- **Text compare:** XML formatting handles non-breaking spaces between elements consistently across browsers.
- **Text compare:** JSON key sorting handles large arrays without a call stack error. JSON and XML formatting preserve lone CR line endings.

## 2026-12-01

### Added

- **Text compare:** Format XML with two-space indentation while preserving mixed text, comments and CDATA.
- **Text compare:** Input editors show line numbers that follow scrolling and word wrap.

### Changed

- **Text compare:** Format JSON uses two spaces, with other indentation choices, minification and key sorting in Advanced JSON.
- **Text compare:** Transforming input and undoing a transform leave the comparison unchanged until Check it! or Update is selected, including with Live input editor enabled.

### Fixed

- **Text compare:** Swap stays centered between the comparison sides regardless of the Export and Clear controls.
- **Text compare:** Scrolling past the end of a comparison or input no longer shifts the surrounding workspace when the input editor is opened or closed.
- **Settings:** Diff color preview highlights only the changed words, leaving the shared Hello text without a word highlight.

## 2026-11-16

### Changed

- **Home:** FAQ explains local comparison processing, free access, browser-local history, and transferring backups between browsers or devices.

## 2026-11-15

### Added

- **QR code:** Scan a QR code from an image. Choose a file, paste with Ctrl+V or the paste button, or drop the image anywhere on the page. The content is shown with a Copy button, and links open only when you click Open link.
- **QR code:** Create Email and Phone QR codes.
- **QR code:** New code shapes: Diamond, Leaf, Vertical bars, Horizontal bars, Plus, and Star. Corners can also be Leaf or Octagon, and corner centers can be Diamond or Star.
- **Image compare:** Each image slot has a Paste button that loads an image from the clipboard.

## 2026-11-03

### Added

- **Markdown:** Download the rendered document as HTML or a PNG image, print it or save it as PDF, and copy it as Markdown or formatted text, even from the editor-only view.
- **Markdown:** Mermaid diagrams can be expanded in a zoomable viewer, copied as an image, and downloaded as PNG or SVG.
- **Markdown:** Full screen mode hides the navigation and keeps the current Editor, Split, or Preview layout.
- **Markdown:** Outline panel lists the document headings, jumps to them in the preview and the editor, and copies a table of contents.
- **Markdown:** Headings get anchors, so links such as `[Intro](#intro)` jump to the matching section.
- **Markdown:** Ctrl+B, Ctrl+I, Ctrl+K, and Ctrl+E (Cmd on macOS) format the selection as bold, italic, link, or inline code.
- **Markdown:** Pressing Enter continues bullet, numbered, task, and quote lists, and Tab or Shift+Tab indents and outdents lines. Press Esc, then Tab to leave the editor.
- **Markdown:** Code blocks show their language and a Copy button, and highlight 21 languages.
- **Markdown:** The toolbar can insert inline or block math, terminal blocks, collapsible sections, footnotes, and Mermaid diagram templates.
- **Markdown:** Tables can be inserted by picking a size on an 8 by 8 grid.
- **Markdown:** The preview shows an estimated reading time.

### Changed

- **Markdown:** Heading levels, text case, and alignment are grouped into compact toolbar menus, with all six heading levels and a Paragraph option.
- **Markdown:** Inline code is highlighted in a rose red color that stays readable in every theme.
- **Markdown:** Mermaid diagram boxes, arrow labels, notes, and groups use distinct theme colors, with notes in a highlighter yellow where the theme allows it.
- **Markdown:** Undo reverts formatting, indentation, and automatic list items separately from the text typed just before them.

### Fixed

- **Markdown:** Footnote links and back links now jump to their targets instead of opening a new tab.
- **Markdown:** Reference links keep working anywhere in the document.
- **Markdown:** Sentences that contain a "|" character render as normal paragraphs instead of raw text.
- **Markdown:** A Mermaid diagram edited while it was rendering no longer keeps showing the previous version.
- **Markdown:** Code blocks keep the full language name, such as `c++`.
- **Markdown:** Formatting from the toolbar, keyboard shortcuts, or paste no longer makes the editor or the preview jump to another position.

## 2026-10-31

### Added

- **Text compare:** Hide unchanged lines with adjustable context, and reveal them step by step or all at once.
- **Text compare:** Case sensitive option that can be turned off to treat uppercase and lowercase letters as equal.
- **Text compare:** Ignore rules that skip text such as timestamps or build numbers on both sides.
- **Text compare:** Transform menu in the input editor to lowercase text, sort lines, replace line breaks with spaces, or trim whitespace on one or both sides.
- **Text compare:** JSON formatting in the Transform menu with 2-space, 4-space, or tab indentation, plus minify and sort keys, keeping numbers and key order exactly.
- **Text compare:** Live input editor option that recalculates the comparison while you edit the input after the first comparison. When it is off, an out-of-date comparison can be updated with one click.

### Changed

- **Text compare:** Test text includes examples for hidden unchanged lines and case sensitivity.
- **Themes:** The Support the project link uses a brighter rose red in every theme.

### Fixed

- **Text compare:** Undo and redo no longer discard text typed after a comparison or merge, and Merge history shows these manual edits.

## 2026-10-25

### Added

- **Themes:** Bubblegum, Forest, Sand, and Space themes.
- **Image compare:** Zoom and pan in every comparison mode with the mouse wheel, pinch, keyboard, Fit and 100% buttons, and double-click.
- **Image compare:** Space + drag pans the Slider view without moving the divider.
- **Image compare:** The Slider divider can be moved with the keyboard.

### Changed

- **Themes:** Themes share one consistent color system with readable contrast in every theme.
- **Themes:** The theme picker groups light and dark themes.
- **Image compare:** The zoom level and position stay the same when switching comparison modes.
- **Image compare:** One control bar holds the zoom, fade, and diff statistics controls in every mode.
- **Image compare:** The Slider divider is slimmer and has no shadow.
- **Image compare:** The Fade slider labels its original and modified ends.
- **Image compare:** Images stay sharp on high-density displays.

### Fixed

- **Image compare:** Files that are not images, cannot be opened, or are too large for the browser now show a message instead of being ignored.
- **Image compare:** Very large comparisons are shown at reduced resolution instead of an empty view.
- **Text compare:** Rapid merges, such as holding an arrow key, are saved to history in order, so undo restores every step.
- **Text compare:** A merge made right after comparing is saved with that comparison in history.
- **History:** A change that cannot be saved to history now shows a message, including when browser storage is full.
- **Markdown:** An invalid Mermaid diagram no longer adds an error graphic below the app, and the diagram renders again once it is fixed.
- **Text compare:** Highlighted rows no longer show thin lines between them when the browser is zoomed.
- **Image compare:** Slider labels and divider arrows now appear for aligned images too.
- **Image compare:** Moving the Fade slider no longer reloads the images.

### Removed

- **Themes:** The Monokai theme. A saved Monokai choice switches to Dark.
