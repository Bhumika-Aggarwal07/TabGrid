import HashMap from "../dsa/HashMap.js";

/**
 * Returns a stable key for comparing normal web URLs.
 *
 * Query strings and fragments stay intact because they can identify different
 * resources or sections. Only a trailing slash on a non-root path is removed.
 * Invalid or unsupported URLs return null instead of throwing.
 */
export function normalizeUrl(value) {
  if (typeof value !== "string" || !value.trim()) {
    return null;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(value.trim());
  } catch {
    return null;
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return null;
  }

  parsedUrl.hostname = parsedUrl.hostname.toLowerCase();
  if ((parsedUrl.protocol === "http:" && parsedUrl.port === "80") || (parsedUrl.protocol === "https:" && parsedUrl.port === "443")) {
    parsedUrl.port = "";
  }

  if (parsedUrl.pathname.length > 1 && parsedUrl.pathname.endsWith("/")) {
    parsedUrl.pathname = parsedUrl.pathname.slice(0, -1);
  }

  return parsedUrl.href;
}

/**
 * Indexes tabs by normalized URL with the custom HashMap.
 * Each HashMap value is an array so more than one tab can share the same URL.
 */
export class DuplicateDetector {
  constructor() {
    this.urlIndex = new HashMap();
  }

  rebuild(workspaces) {
    this.urlIndex = new HashMap();
    workspaces.forEach((workspace) => {
      workspace.tabs.forEach((tab) => this.indexTab(workspace, tab));
    });
  }

  indexTab(workspace, tab) {
    const normalizedUrl = normalizeUrl(tab.url);
    if (!normalizedUrl) {
      return null;
    }

    const matches = this.urlIndex.get(normalizedUrl) ?? [];
    if (!matches.some((entry) => entry.workspace.id === workspace.id && entry.tab.id === tab.id)) {
      matches.push({ workspace, tab });
      this.urlIndex.set(normalizedUrl, matches);
    }

    return normalizedUrl;
  }

  removeTab(workspaceId, tabId, url) {
    const normalizedUrl = normalizeUrl(url);
    if (!normalizedUrl) {
      return false;
    }

    const matches = this.urlIndex.get(normalizedUrl);
    if (!matches) {
      return false;
    }

    const remainingMatches = matches.filter((entry) => entry.workspace.id !== workspaceId || entry.tab.id !== tabId);
    if (!remainingMatches.length) {
      this.urlIndex.delete(normalizedUrl);
    } else {
      this.urlIndex.set(normalizedUrl, remainingMatches);
    }

    return remainingMatches.length !== matches.length;
  }

  findMatches(url) {
    const normalizedUrl = normalizeUrl(url);
    if (!normalizedUrl) {
      return [];
    }

    const matches = this.urlIndex.get(normalizedUrl) ?? [];
    return matches.map(({ workspace, tab }) => ({
      normalizedUrl,
      workspaceId: workspace.id,
      workspaceName: workspace.name,
      tabId: tab.id,
      tabTitle: tab.title,
      url: tab.url
    }));
  }

  countDuplicateTabs() {
    return this.urlIndex.values().reduce((total, matches) => total + Math.max(0, matches.length - 1), 0);
  }
}

export default DuplicateDetector;
