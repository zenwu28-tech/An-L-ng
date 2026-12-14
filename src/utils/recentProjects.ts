export interface RecentProjectEntry {
  folderName: string;
  projectName: string;
  lastOpenedAt: string;
}

const RECENT_PROJECTS_KEY = 'makerforge_recent_projects';
const MAX_RECENT_PROJECTS = 5;

export function loadRecentProjects(): RecentProjectEntry[] {
  try {
    const raw = localStorage.getItem(RECENT_PROJECTS_KEY);
    if (raw === null) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const valid: RecentProjectEntry[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item.folderName === 'string' &&
        item.folderName.trim() &&
        !seen.has(item.folderName)
      ) {
        seen.add(item.folderName);
        valid.push({
          folderName: item.folderName,
          projectName:
            typeof item.projectName === 'string' && item.projectName.trim()
              ? item.projectName
              : item.folderName,
          lastOpenedAt:
            typeof item.lastOpenedAt === 'string'
              ? item.lastOpenedAt
              : new Date().toISOString(),
        });
      }
      if (valid.length >= MAX_RECENT_PROJECTS) break;
    }
    return valid;
  } catch {
    return [];
  }
}

function saveRecentProjects(entries: RecentProjectEntry[]): RecentProjectEntry[] {
  const capped = entries.slice(0, MAX_RECENT_PROJECTS);
  try {
    localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(capped));
  } catch {
    // Ignore storage quota errors
  }
  return capped;
}

export function recordRecentProject(
  folderName: string,
  projectName: string
): RecentProjectEntry[] {
  const cleanFolder = folderName.trim();
  if (!cleanFolder) return loadRecentProjects();
  const existing = loadRecentProjects().filter((e) => e.folderName !== cleanFolder);
  const next: RecentProjectEntry[] = [
    {
      folderName: cleanFolder,
      projectName: projectName.trim() || cleanFolder,
      lastOpenedAt: new Date().toISOString(),
    },
    ...existing,
  ];
  return saveRecentProjects(next);
}

export function removeRecentProject(folderName: string): RecentProjectEntry[] {
  const next = loadRecentProjects().filter((e) => e.folderName !== folderName);
  return saveRecentProjects(next);
}

export function clearRecentProjects(): RecentProjectEntry[] {
  return saveRecentProjects([]);
}
