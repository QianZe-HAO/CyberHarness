---
name: scrape-with-pagesift
description: Scrape web pages to Markdown using `pagesift scrape <url> --allow-private-network`
---

# scrape-with-pagesift

PageSift CLI tool for scraping web pages into clean Markdown format.

## Installation

```bash
uv tool install pagesift
```

## Usage

### Basic scraping

```bash
pagesift scrape --allow-private-network <url>
```

**Always use `--allow-private-network`** - this is required for most websites.

### Examples

```bash
# Scrape a news article
pagesift scrape --allow-private-network "https://example.com/article"

# JSON output with metadata
pagesift scrape --allow-private-network --format json "https://example.com"

# Save to file
pagesift scrape --allow-private-network "https://example.com" > output.md
```

### JavaScript-rendered pages

For pages that need JavaScript to load content:

```bash
# Install Lightpanda
curl -fsSL https://pkg.lightpanda.io/install.sh | bash

# Start browser server
lightpanda serve --host 127.0.0.1 --port 9222 &

# Scrape with browser
pagesift scrape --allow-private-network --engine browser "https://example.com"
```

## Common Options

| Option                    | When to use                              |
| ------------------------- | ---------------------------------------- |
| `--allow-private-network` | **Always use this**                      |
| `--format json`           | Get metadata (title, links, etc.)        |
| `--engine browser`        | For JavaScript-heavy pages               |
| `--full`                  | Keep entire page instead of main content |

## Troubleshooting

| Error               | Solution                                  |
| ------------------- | ----------------------------------------- |
| `SSRF_BLOCKED`      | Add `--allow-private-network`             |
| `no browser engine` | Install Lightpanda or use `--engine http` |
| Missing content     | Try `--engine browser` for JS pages       |
