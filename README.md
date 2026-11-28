# TabFlow

TabFlow is an intelligent browser workspace manager.

## Phase 1: Frontend foundation

TabFlow is a standalone browser workspace manager prototype built with HTML, CSS, and vanilla JavaScript. It is a web application, not a browser extension. The current interface uses clearly labeled sample data; workspace creation is an in-memory preview and does not persist after a refresh.

### Run locally

Open `index.html` in a modern browser, or serve this folder with any static file server. No build step, package installation, or framework is required. For example, with Node.js installed, run `npx serve .` from the project root and open the address it prints.

### Current pages

- Overview dashboard
- Workspaces, including an in-memory create-workspace interaction
- Recently Closed and Saved Sessions empty states
- Analytics sample layout
- HashMap and Stack visualizer concept placeholders

Use the sidebar to switch pages without reloading. On small screens, use the menu button in the top bar to open navigation.

### Project structure

```text
TabFlow/
├── index.html                 # application entry point
├── README.md                  # project documentation
├── .gitignore                 # ignored local/generated files
├── src/
│   ├── css/
│   │   ├── style.css           # global layout and responsive styles
│   │   └── components.css      # reusable component styles
│   ├── js/
│   │   └── app.js              # navigation and workspace preview
│   └── dsa/                    # future custom data structures
├── tests/                      # future automated tests
└── assets/
    ├── icons/                  # future standalone icon assets
    └── images/                 # future raster/image assets
```

`src/js/` contains browser application code, `src/dsa/` is reserved for custom data structures, `src/css/` contains stylesheets, `tests/` is for automated tests, and `assets/` is for static files referenced by the UI. The assets directories are intentionally empty because the current UI uses inline SVG and CSS-only visuals.

### Planned modules

Only implemented code is included in the repository. Create these modules when their corresponding features are implemented, rather than adding empty placeholders:

- `src/js/workspace.js` — persistent workspace operations
- `src/js/tab-manager.js` — browser tab lifecycle operations
- `src/js/duplicate-detector.js` — duplicate URL detection
- `src/js/session-manager.js` — saved session operations
- `src/js/analytics.js` — usage analytics
- `src/js/storage-manager.js` — persistence adapter
- `src/dsa/HashMap.js` and `src/dsa/Stack.js` — custom data structures
- `tests/hashmap.test.js` and `tests/stack.test.js` — data-structure tests

Persistence, tab management, session restoration, duplicate detection, and the custom HashMap and Stack are planned for later phases.
