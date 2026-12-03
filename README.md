# TabFlow

TabFlow is a browser-workspace manager with a vanilla JavaScript frontend and Java backend. It groups simulated browser tabs into named workspaces, detects duplicate URLs, restores recently closed tabs, and visualizes the custom Java data structures that power those features.

## Project layout

```text
TabFlow/
|-- frontend/                              # Browser UI, served by the Java server
|   |-- index.html
|   |-- css/
|   |   |-- style.css
|   |   `-- components.css
|   `-- js/
|       `-- app.js                         # API client and UI event handling
|-- backend/
|   |-- Start-TabFlow.ps1                  # Builds and starts the application
|   |-- data/tabgrid-state.json            # Local persisted state
|   |-- lib/json-20250517.jar              # Bundled JSON dependency
|   `-- src/
|       |-- main/java/com/tabflow/
|       |   |-- api/TabFlowServer.java
|       |   |-- dsa/                        # Custom Java data structures
|       |   |-- model/
|       |   |-- persistence/
|       |   `-- service/
|       `-- test/java/com/tabflow/dsa/     # Java DSA tests
|-- .gitignore
`-- README.md
```

## Active architecture

```text
Frontend (frontend/js/app.js)
        |
        | HTTP /api
        v
Java server (TabFlowServer)
        |
        v
TabFlowService + custom Java data structures + JSON state file
```

## Custom data structures

All active DSA code is Java under `backend/src/main/java/com/tabflow/dsa/`:

- `CustomHashMap.java`: a fixed-bucket, separate-chaining map for global normalized-URL duplicate detection.
- `CustomStack.java`: an `ArrayList`-backed LIFO stack for recently closed tab history.
- `CustomMinHeap.java`: a binary min heap for deadline reminders.

Tests for them are in `backend/src/test/java/com/tabflow/dsa/`. There are no duplicate JavaScript DSA implementations or JavaScript test suites in the project.

## Run on Windows

1. Open PowerShell in the project root.
2. Run:

   ```powershell
   .\backend\Start-TabFlow.ps1
   ```

3. Open http://localhost:8080.
4. Stop the server with `Ctrl+C`.

The launcher compiles into the system temporary directory, avoiding OneDrive build-file locking. Do not use Live Server, `py -m http.server`, or `npx serve`: they do not start the Java API.

If execution policy blocks the script for this session:

```powershell
powershell -ExecutionPolicy Bypass -File .\backend\Start-TabFlow.ps1
```

## Run Java DSA tests

```powershell
$buildPath = Join-Path $env:TEMP 'tabflow-tests'
$jsonJar = (Resolve-Path .\backend\lib\json-20250517.jar).Path
$sources = Get-ChildItem -Recurse -File .\backend\src\main\java, .\backend\src\test\java -Filter *.java | ForEach-Object FullName
javac --add-modules jdk.httpserver -cp $jsonJar -d $buildPath $sources
java -ea -cp "$buildPath;$jsonJar" com.tabflow.dsa.CustomHashMapTest
java -ea -cp "$buildPath;$jsonJar" com.tabflow.dsa.CustomStackTest
java -ea -cp "$buildPath;$jsonJar" com.tabflow.dsa.CustomMinHeapTest
```
