# TabFlow

TabFlow is a browser-workspace manager built with HTML, CSS, and modular vanilla JavaScript. It helps a user group simulated browser tabs into named workspaces, identify duplicate URLs, restore recently closed tabs, and explore the custom data structures used by the application.

## Problem statement

Opening many browser tabs makes it difficult to keep different projects, research topics, and personal browsing separate. TabFlow provides a focused interface for organising URLs into workspaces while demonstrating how core data structures can solve practical browser-management problems.

## Objectives

- Organise tabs into independently named workspaces.
- Detect the same URL across every workspace before it is opened again.
- Allow duplicates only after an explicit user decision.
- Restore closed tabs using last-in, first-out history.
- Persist the application state locally in the browser.
- Demonstrate custom HashMap and Stack implementations in an interactive visualizer.

## Technologies used

- HTML5
- CSS3
- JavaScript (ES modules)
- Node.js built-in test runner (`node:test`)
- Browser `localStorage`

No framework, backend, database, external data-structure library, or npm project dependency is required.

## Features

- Create, switch, rename, and delete workspaces.
- Add simulated tabs with validated HTTP or HTTPS URLs.
- Open a simulated tab’s URL in a real, separate browser tab. TabFlow does not embed websites inside its interface.
- Detect duplicate URLs across all workspaces and choose to cancel, switch to the existing tab, or open another copy.
- Close tabs and restore the latest or a selected recently closed tab.
- Persist workspaces, tabs, active selections, and recently closed history with `localStorage`.
- Safely recover valid saved records when individual stored records are malformed.
- Interactively inspect the same custom HashMap and Stack classes that power the application.

## Project structure

```text
TabFlow/
├── index.html
├── README.md
├── .gitignore
├── src/
│   ├── css/
│   │   ├── style.css              # Layout, theme, and responsive styling
│   │   └── components.css         # Component and feature styling
│   ├── dsa/
│   │   ├── HashMap.js             # Custom chained HashMap
│   │   └── Stack.js               # Custom array-backed Stack
│   └── js/
│       ├── app.js                 # UI coordination and event handling
│       ├── workspace.js           # Workspace lifecycle and HashMap storage
│       ├── tab-manager.js         # Tab lifecycle and index coordination
│       ├── duplicate-detector.js  # URL normalization and duplicate index
│       ├── recently-closed.js     # Recently closed Stack operations
│       ├── storage-manager.js     # Versioned localStorage persistence
│       ├── hashmap-visualizer.js  # HashMap visualizer adapter
│       └── stack-visualizer.js    # Stack visualizer adapter
├── tests/
│   ├── hashmap.test.js
│   ├── stack.test.js
│   ├── workspace.test.js
│   ├── duplicate-detector.test.js
│   ├── recently-closed.test.js
│   ├── storage-manager.test.js
│   └── dsa-visualizer.test.js
└── assets/
    ├── icons/
    └── images/
```

## Custom data structures

### HashMap

`src/dsa/HashMap.js` is a custom HashMap, not JavaScript’s built-in `Map`. It uses a fixed-size array of buckets. The hash function converts a key to a deterministic unsigned numeric hash, then calculates `hash % bucketCount` to select a bucket.

Each bucket stores key-value entries in an array. If two keys select the same bucket, both entries remain in that bucket: this is **separate chaining**. Searches compare the original keys, so a collision does not overwrite an unrelated entry. The current implementation intentionally uses a fixed bucket capacity and does not automatically resize.

TabFlow uses this HashMap for:

- Workspace ID → workspace lookup in `WorkspaceManager`.
- Normalized URL → matching open-tab entries in `DuplicateDetector`.
- The live HashMap visualizer.

### Stack

`src/dsa/Stack.js` is a custom Stack backed by an array. Its top is the last array element, so `push()` adds to the top and `pop()` removes from the top.

TabFlow uses this Stack for:

- Recently closed tab history.
- Latest-tab restoration in last-in, first-out (LIFO) order.
- The live Stack visualizer.

For example, if tabs A, then B, are closed, B is restored first because it was the last item pushed to the Stack.

### Important time complexities

| Operation | Average time | Worst case |
| --- | --- | --- |
| HashMap `set`, `get`, `has`, `delete` | O(1) | O(n) in one collision chain |
| Duplicate URL lookup | O(1), plus returned matches | O(n) in one collision chain |
| Stack `push`, `pop`, `peek`, `size`, `isEmpty` | O(1) | O(1) |
| Restore selected older closed tab | O(n) | O(n) |

## Duplicate URL detection

Before adding a tab, TabFlow validates it as an HTTP or HTTPS URL and normalizes it for comparison:

- Hostnames are lowercase.
- Default ports (`:80` for HTTP and `:443` for HTTPS) are removed.
- A trailing slash on a non-root path is treated as equivalent.
- Paths, query parameters, and fragments are kept because they can identify different resources.

The `DuplicateDetector` keeps an incremental custom-HashMap index. It is built once when saved data is hydrated, then updated when a tab is added, closed, restored, edited, or removed with a deleted workspace. A lookup does not rebuild the whole index. Multiple entries for one normalized URL are stored in the same index value so **Open Anyway** remains supported without stale or lost matches.

## Persistence and validation

TabFlow stores JSON under the browser key `tabflow.app-state`. The saved JSON contains plain workspace, tab, selection, and recently closed records; custom HashMap and Stack instances are rebuilt after loading.

During restoration, every workspace, tab, URL, timestamp, ID, and active-record reference is checked. Only HTTP(S) URLs are accepted. `javascript:`, `data:`, `file:`, malformed URLs, duplicate identifiers, and incomplete records are ignored while other valid records are retained. Corrupted JSON or an incompatible saved-state version is left untouched until the user chooses the recovery action.

## Run the application on Windows

Use a local static server because the application uses JavaScript modules.

1. Open PowerShell in the project folder.
2. Start one of these servers:

   ```powershell
   py -m http.server 8000
   ```

   Or, if you prefer Node.js:

   ```powershell
   npx serve .
   ```

3. Open the address shown by the server. With Python, it is usually `http://localhost:8000`.
4. Stop the server with `Ctrl+C`.

## How to use TabFlow

1. Use **New workspace** to create a workspace.
2. Select a workspace and add a title and HTTP(S) URL in its tab form.
3. If a matching normalized URL is already open, choose **Open Anyway**, **Cancel**, or **Switch to Existing Tab**.
4. Close a tab to add it to **Recently Closed**. Restore the latest item or a chosen entry.
5. Use **DSA Visualizer** to insert, search, and delete HashMap entries, or push, pop, and peek Stack values. These controls operate on real custom class instances used by the visualizer.

## Run the automated tests

From PowerShell in the project root:

```powershell
node --experimental-default-type=module --test tests\hashmap.test.js tests\stack.test.js tests\workspace.test.js tests\duplicate-detector.test.js tests\recently-closed.test.js tests\storage-manager.test.js tests\dsa-visualizer.test.js
```

## Current limitations

- Tabs are simulated records, not real browser tabs controlled by an extension.
- TabFlow opens a URL in a separate browser tab; it cannot read or manage that tab afterwards.
- Data is stored only in the current browser’s localStorage. There is no sign-in, cloud synchronization, sharing, or backend.
- HashMap bucket capacity is fixed; automatic resizing is not implemented.
- Recently closed history is local to this browser and has no configured size limit.
- Saved sessions and analytics are intentionally not included because they do not have complete implementations.
