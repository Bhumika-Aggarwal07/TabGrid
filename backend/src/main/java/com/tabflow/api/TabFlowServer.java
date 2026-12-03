package com.tabflow.api;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import com.tabflow.dsa.CustomHashMap;
import com.tabflow.model.ClosedTab;
import com.tabflow.model.Reminder;
import com.tabflow.model.Tab;
import com.tabflow.model.Workspace;
import com.tabflow.persistence.StateStore;
import com.tabflow.service.TabFlowService;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** JDK-only server that hosts both the TabFlow UI and its Java API. */
public final class TabFlowServer {
    private static final int DEFAULT_PORT = 8080;
    private final TabFlowService service = new TabFlowService();
    private final StateStore stateStore;
    private final Path projectRoot;
    private final Path frontendRoot;

    private TabFlowServer(Path projectRoot) {
        this.projectRoot = projectRoot;
        frontendRoot = projectRoot.resolve("frontend").normalize();
        stateStore = new StateStore(projectRoot.resolve("backend/data/tabgrid-state.json"));
        stateStore.loadInto(service);
        if (service.workspaces().isEmpty()) service.createWorkspace("Demo workspace");
        service.processDueReminders(System.currentTimeMillis());
        save();
    }

    public static void main(String[] args) throws IOException {
        int port = configuredPort();
        TabFlowServer application = new TabFlowServer(Path.of(System.getProperty("user.dir")).toAbsolutePath().normalize());
        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.createContext("/api", application::handleApi);
        server.createContext("/", application::serveStatic);
        server.start();
        System.out.printf("TabFlow is running at http://localhost:%d/%n", port);
    }

    private void handleApi(HttpExchange exchange) throws IOException {
        addCors(exchange);
        if ("OPTIONS".equals(exchange.getRequestMethod())) { exchange.sendResponseHeaders(204, -1); return; }
        try {
            service.processDueReminders(System.currentTimeMillis());
            String path = exchange.getRequestURI().getPath().substring(4);
            String method = exchange.getRequestMethod();
            JSONObject body = body(exchange);
            JSONObject response;
            boolean changed = false;
            if (method.equals("GET") && path.equals("/state")) response = stateJson();
            else if (method.equals("POST") && path.equals("/workspaces")) { service.createWorkspace(body.optString("name")); changed = true; response = stateJson(); }
            else if (method.equals("POST") && path.matches("/workspaces/[^/]+/activate")) { service.activateWorkspace(path.split("/")[2]); changed = true; response = stateJson(); }
            else if (method.equals("POST") && path.matches("/workspaces/[^/]+/rename")) { service.renameWorkspace(path.split("/")[2], body.optString("name")); changed = true; response = stateJson(); }
            else if (method.equals("DELETE") && path.matches("/workspaces/[^/]+")) { service.deleteWorkspace(path.split("/")[2]); changed = true; response = stateJson(); }
            else if (method.equals("POST") && path.equals("/tabs")) { service.addTab(body.optString("title"), body.optString("url"), body.optBoolean("allowDuplicate", false)); changed = true; response = stateJson(); }
            else if (method.equals("POST") && path.matches("/tabs/[^/]+/select")) { service.selectTab(path.split("/")[2]); changed = true; response = stateJson(); }
            else if (method.equals("DELETE") && path.matches("/tabs/[^/]+")) { service.closeTab(path.split("/")[2]); changed = true; response = stateJson(); }
            else if (method.equals("POST") && path.matches("/recent/[^/]+/restore")) { service.restoreLatest(path.split("/")[2]); changed = true; response = stateJson(); }
            else if (method.equals("POST") && path.equals("/reminders")) { service.setReminder(body.optString("tabId"), body.optString("title"), body.getLong("deadline")); changed = true; response = stateJson(); }
            else if (method.equals("DELETE") && path.matches("/reminders/[^/]+")) { service.cancelReminder(path.split("/")[2]); changed = true; response = stateJson(); }
            else { sendJson(exchange, 404, new JSONObject().put("error", "Endpoint not found.")); return; }
            if (changed || (method.equals("GET") && path.equals("/state"))) save();
            sendJson(exchange, 200, response);
        } catch (TabFlowService.DuplicateUrlException duplicate) {
            JSONArray matches = new JSONArray(); for (TabFlowService.TabReference match : duplicate.matches()) matches.put(referenceJson(match));
            sendJson(exchange, 409, new JSONObject().put("error", duplicate.getMessage()).put("code", "duplicate").put("matches", matches));
        } catch (TabFlowService.NotFoundException error) { sendJson(exchange, 404, new JSONObject().put("error", error.getMessage())); }
        catch (IllegalArgumentException | IllegalStateException error) { sendJson(exchange, 400, new JSONObject().put("error", error.getMessage())); }
        catch (Exception error) { error.printStackTrace(); sendJson(exchange, 500, new JSONObject().put("error", "Unexpected server error.")); }
    }

    private JSONObject stateJson() {
        JSONObject result = new JSONObject().put("activeWorkspaceId", service.activeWorkspaceId());
        JSONArray workspaces = new JSONArray(); for (Workspace workspace : service.workspaces()) workspaces.put(workspaceJson(workspace)); result.put("workspaces", workspaces);
        Workspace active = service.activeWorkspace(); JSONObject recent = new JSONObject().put("size", active == null ? 0 : active.recentlyClosed().size()); if (active != null) { JSONArray stack = new JSONArray(); for (ClosedTab closed : active.recentlyClosed().snapshotBottomToTop()) stack.put(closedTabJson(closed)); recent.put("entriesBottomToTop", stack); if (active.recentlyClosed().peek() != null) recent.put("top", closedTabJson(active.recentlyClosed().peek())); } result.put("recent", recent);
        JSONObject hashMap = new JSONObject().put("size", service.duplicateIndex().size()).put("bucketCount", service.duplicateIndex().bucketCount());
        JSONArray buckets = new JSONArray(); for (List<CustomHashMap.EntrySnapshot<String, List<TabFlowService.TabReference>>> bucket : service.duplicateIndex().bucketSnapshot()) { JSONArray chain = new JSONArray(); for (CustomHashMap.EntrySnapshot<String, List<TabFlowService.TabReference>> entry : bucket) { JSONArray references = new JSONArray(); for (TabFlowService.TabReference reference : entry.value()) references.put(referenceJson(reference)); chain.put(new JSONObject().put("key", entry.key()).put("references", references)); } buckets.put(chain); }
        result.put("hashMap", hashMap.put("buckets", buckets));
        JSONArray heap = new JSONArray(); for (Reminder reminder : service.reminders().snapshot()) heap.put(reminderJson(reminder)); JSONArray due = new JSONArray(); for (Reminder reminder : service.dueReminders()) due.put(reminderJson(reminder)); result.put("heap", heap).put("dueReminders", due);
        return result;
    }

    private void serveStatic(HttpExchange exchange) throws IOException {
        if (!exchange.getRequestMethod().equals("GET") && !exchange.getRequestMethod().equals("HEAD")) { exchange.sendResponseHeaders(405, -1); return; }
        String requested = exchange.getRequestURI().getPath().equals("/") ? "index.html" : exchange.getRequestURI().getPath().substring(1);
        Path file = frontendRoot.resolve(requested).normalize();
        if (!file.startsWith(frontendRoot) || !Files.isRegularFile(file)) { exchange.sendResponseHeaders(404, -1); return; }
        byte[] content = Files.readAllBytes(file); exchange.getResponseHeaders().set("Content-Type", contentType(file.toString())); exchange.sendResponseHeaders(200, exchange.getRequestMethod().equals("HEAD") ? -1 : content.length); if (!exchange.getRequestMethod().equals("HEAD")) exchange.getResponseBody().write(content); exchange.close();
    }

    private void save() { try { stateStore.save(service); } catch (IOException error) { throw new IllegalStateException("Could not save application state.", error); } }
    private static JSONObject body(HttpExchange exchange) throws IOException { if (!exchange.getRequestMethod().equals("POST")) return new JSONObject(); String raw = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8); return raw.isBlank() ? new JSONObject() : new JSONObject(raw); }
    private static void sendJson(HttpExchange exchange, int status, JSONObject value) throws IOException { byte[] response = value.toString().getBytes(StandardCharsets.UTF_8); exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8"); exchange.sendResponseHeaders(status, response.length); exchange.getResponseBody().write(response); exchange.close(); }
    private static void addCors(HttpExchange exchange) { exchange.getResponseHeaders().set("Access-Control-Allow-Origin", "*"); exchange.getResponseHeaders().set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS"); exchange.getResponseHeaders().set("Access-Control-Allow-Headers", "Content-Type"); }
    private static JSONObject workspaceJson(Workspace workspace) { JSONObject value = new JSONObject().put("id", workspace.id()).put("name", workspace.name()).put("activeTabId", workspace.activeTabId()); JSONArray tabs = new JSONArray(); for (Tab tab : workspace.tabs()) tabs.put(tabJson(tab)); return value.put("tabs", tabs); }
    private static JSONObject tabJson(Tab tab) { return new JSONObject().put("id", tab.id()).put("title", tab.title()).put("url", tab.url()).put("createdAt", tab.createdAtEpochMillis()); }
    private static JSONObject closedTabJson(ClosedTab closed) { return new JSONObject().put("tab", tabJson(closed.tab())).put("originalWorkspaceId", closed.originalWorkspaceId()).put("originalWorkspaceName", closed.originalWorkspaceName()).put("closedAt", closed.closedAtEpochMillis()); }
    private static JSONObject reminderJson(Reminder reminder) { return new JSONObject().put("id", reminder.id()).put("tabId", reminder.tabId()).put("title", reminder.title()).put("url", reminder.url()).put("workspaceId", reminder.workspaceId()).put("workspaceName", reminder.workspaceName()).put("deadline", reminder.deadlineEpochMillis()); }
    private static JSONObject referenceJson(TabFlowService.TabReference reference) { return new JSONObject().put("workspaceId", reference.workspaceId()).put("workspaceName", reference.workspaceName()).put("tabId", reference.tabId()).put("tabTitle", reference.tabTitle()).put("url", reference.url()); }
    private static String contentType(String name) { if (name.endsWith(".html")) return "text/html; charset=utf-8"; if (name.endsWith(".js")) return "text/javascript; charset=utf-8"; if (name.endsWith(".css")) return "text/css; charset=utf-8"; return "application/octet-stream"; }
    private static int configuredPort() { String value = System.getenv("TABGRID_PORT"); if (value == null || value.isBlank()) return DEFAULT_PORT; try { int port = Integer.parseInt(value); if (port < 1 || port > 65535) throw new NumberFormatException(); return port; } catch (NumberFormatException error) { throw new IllegalArgumentException("TABGRID_PORT must be an integer from 1 to 65535."); } }
}
