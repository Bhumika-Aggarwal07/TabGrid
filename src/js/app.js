"use strict";

const pageNames = {
  overview: "Overview",
  workspaces: "Workspaces",
  "recently-closed": "Recently Closed",
  "saved-sessions": "Saved Sessions",
  analytics: "Analytics",
  "dsa-visualizer": "DSA Visualizer"
};

const pageViews = document.querySelectorAll("[data-page]");
const pageLinks = document.querySelectorAll("[data-page-link]");
const sidebar = document.querySelector("#sidebar");
const mobileMenuButton = document.querySelector(".mobile-menu-button");
const sidebarScrim = document.querySelector(".sidebar-scrim");
const workspaceDialog = document.querySelector("#workspace-dialog");
const workspaceForm = document.querySelector("#workspace-form");
const workspaceNameInput = document.querySelector("#workspace-name");
const liveAnnouncement = document.querySelector("#live-announcement");
let createdWorkspaceCount = 0;

function showPage(pageName) {
  if (!Object.prototype.hasOwnProperty.call(pageNames, pageName)) return;

  pageViews.forEach((view) => {
    const isCurrentPage = view.dataset.page === pageName;
    view.hidden = !isCurrentPage;
    view.classList.toggle("is-visible", isCurrentPage);
  });

  pageLinks.forEach((link) => {
    const isCurrentPage = link.dataset.pageLink === pageName;
    if (link.classList.contains("nav-link")) {
      link.classList.toggle("is-active", isCurrentPage);
      if (isCurrentPage) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    }
  });

  document.querySelector("#breadcrumb-current").textContent = pageNames[pageName];
  document.title = `${pageNames[pageName]} — TabFlow`;
  closeMobileNavigation();
}

function closeMobileNavigation() {
  document.body.classList.remove("nav-open");
  mobileMenuButton.setAttribute("aria-expanded", "false");
  mobileMenuButton.setAttribute("aria-label", "Open navigation");
}

function openWorkspaceDialog() {
  workspaceDialog.showModal();
  workspaceNameInput.focus();
}

function createWorkspaceCard(name, count) {
  const article = document.createElement("article");
  article.className = "workspace-card workspace-card-purple";

  const top = document.createElement("div");
  top.className = "workspace-card-top";

  const icon = document.createElement("span");
  icon.className = "workspace-card-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = '<svg class="icon"><use href="#i-folder"></use></svg>';

  const visual = document.createElement("div");
  visual.className = "workspace-card-visual visual-purple";
  visual.setAttribute("aria-hidden", "true");
  visual.innerHTML = '<span class="visual-shape shape-one"></span><span class="visual-shape shape-two"></span><span class="visual-window"><i></i><i></i><i></i><b></b><em></em></span>';

  const title = document.createElement("h2");
  title.textContent = name;

  const description = document.createElement("p");
  description.textContent = "A fresh space for your next project";

  const footer = document.createElement("div");
  footer.className = "workspace-card-footer";
  footer.innerHTML = `<span><strong>${count}</strong> tabs</span><span>Just created</span>`;

  top.append(icon);
  article.append(top, visual, title, description, footer);
  return article;
}

function createWorkspaceRow(name) {
  const row = document.createElement("article");
  row.className = "workspace-row";

  const monogram = document.createElement("span");
  monogram.className = "workspace-monogram monogram-purple";
  monogram.textContent = name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
  monogram.setAttribute("aria-hidden", "true");

  const copy = document.createElement("span");
  copy.className = "workspace-row-copy";
  const title = document.createElement("strong");
  title.textContent = name;
  const detail = document.createElement("small");
  detail.textContent = "Just created";
  copy.append(title, detail);

  const tabCount = document.createElement("span");
  tabCount.className = "workspace-tab-count";
  tabCount.innerHTML = '00 <small>tabs</small>';

  row.append(monogram, copy, tabCount);
  return row;
}

pageLinks.forEach((link) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    showPage(link.dataset.pageLink);
  });
});

document.querySelectorAll("[data-open-workspace-dialog]").forEach((button) => {
  button.addEventListener("click", openWorkspaceDialog);
});

document.querySelectorAll("[data-close-workspace-dialog]").forEach((button) => {
  button.addEventListener("click", () => workspaceDialog.close());
});

workspaceDialog.addEventListener("click", (event) => {
  if (event.target === workspaceDialog) workspaceDialog.close();
});

workspaceForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = workspaceNameInput.value.trim();
  if (!name) {
    workspaceNameInput.focus();
    return;
  }

  createdWorkspaceCount += 1;
  document.querySelector("#workspace-card-grid").prepend(createWorkspaceCard(name, 0));
  document.querySelector("#overview-workspace-list").prepend(createWorkspaceRow(name));

  const total = 3 + createdWorkspaceCount;
  document.querySelector("#workspace-stat").textContent = String(total).padStart(2, "0");
  document.querySelector("#nav-workspace-count").textContent = String(total).padStart(2, "0");
  liveAnnouncement.textContent = `Workspace ${name} created. It is empty and will not persist after refresh.`;
  workspaceForm.reset();
  workspaceDialog.close();
});

mobileMenuButton.addEventListener("click", () => {
  const isOpen = document.body.classList.toggle("nav-open");
  mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
  mobileMenuButton.setAttribute("aria-label", isOpen ? "Close navigation" : "Open navigation");
});

sidebarScrim.addEventListener("click", closeMobileNavigation);
sidebar.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMobileNavigation();
});
