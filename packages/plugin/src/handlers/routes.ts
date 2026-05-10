type RouteNode = {
  path: string;
  type: "route" | "layout";
  children?: RouteNode[];
};

export function handleGetRoutes(
  getRouteManifest: (() => unknown) | null,
): { routes: RouteNode[] } | { error: string } {
  if (!getRouteManifest) {
    return { error: "Route manifest not available. Is the app using Expo Router?" };
  }

  try {
    const manifest = getRouteManifest();
    return { routes: normalizeRoutes(manifest) };
  } catch {
    return { error: "Failed to read route manifest" };
  }
}

function normalizeRoutes(manifest: unknown): RouteNode[] {
  if (!manifest || typeof manifest !== "object") return [];
  if (Array.isArray(manifest)) {
    return manifest.map(normalizeRoute).filter(Boolean) as RouteNode[];
  }
  const m = manifest as Record<string, unknown>;
  if (m.children && Array.isArray(m.children)) {
    return normalizeRoutes(m.children);
  }
  return [normalizeRoute(manifest)].filter(Boolean) as RouteNode[];
}

function normalizeRoute(route: unknown): RouteNode | null {
  if (!route || typeof route !== "object") return null;
  const r = route as Record<string, unknown>;

  const path = (r.route ?? r.path ?? r.name ?? "") as string;
  const children = r.children
    ? normalizeRoutes(r.children)
    : undefined;
  const type: "route" | "layout" =
    children && children.length > 0 ? "layout" : "route";

  return { path, type, children: children?.length ? children : undefined };
}
