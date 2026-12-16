const TARGETS = [
  { id: "user-profiles", sourceKind: "firestore-collection", sourcePath: "users", category: "firestore-export", sensitivity: "personal", status: "candidate" },
  { id: "workspace-documents", sourceKind: "firestore-collection", sourcePath: "workspaces", category: "firestore-export", sensitivity: "tenant-data", status: "candidate" },
  { id: "workspace-memberships", sourceKind: "firestore-subcollection", sourcePath: "workspaces/{workspaceId}/members", category: "firestore-export", sensitivity: "personal-and-authority", status: "candidate" },
  { id: "workspace-notices", sourceKind: "firestore-subcollection", sourcePath: "workspaces/{workspaceId}/notices", category: "firestore-export", sensitivity: "user-content", status: "candidate" },
  { id: "workspace-schedules", sourceKind: "firestore-subcollection", sourcePath: "workspaces/{workspaceId}/schedules", category: "firestore-export", sensitivity: "user-content", status: "candidate" },
  { id: "workspace-timetable-rows", sourceKind: "firestore-subcollection", sourcePath: "workspaces/{workspaceId}/timetable", category: "firestore-export", sensitivity: "education-data", status: "candidate" },
  { id: "workspace-settings", sourceKind: "firestore-subcollection", sourcePath: "workspaces/{workspaceId}/settings", category: "firestore-export", sensitivity: "configuration", status: "candidate" },
  { id: "workspace-timetable-sets-periods", sourceKind: "legacy-workspace-sync-key", sourcePath: "timetableSets, periodTimes", category: "firestore-export", sensitivity: "education-data", status: "hold-schema-verification" },
  { id: "audit-logs", sourceKind: "firestore-collection", sourcePath: "adminLogs, systemEventLogs", category: "firestore-export", sensitivity: "sensitive-operational", status: "hold-retention-review" },
  { id: "auth-user-metadata", sourceKind: "firebase-auth", sourcePath: "Auth user metadata", category: "auth-metadata", sensitivity: "personal", status: "candidate-metadata-only" },
  { id: "storage-object-metadata", sourceKind: "firebase-storage", sourcePath: "Storage object metadata", category: "storage-metadata", sensitivity: "may-contain-personal-data", status: "candidate-metadata-only" },
  { id: "firestore-rules", sourceKind: "repository-artifact", sourcePath: "firestore.rules", category: "rules", sensitivity: "security-policy", status: "approved-source-only" },
  { id: "firestore-indexes", sourceKind: "repository-artifact", sourcePath: "firestore.indexes.json", category: "indexes", sensitivity: "configuration", status: "approved-source-only" },
  { id: "release-manifest", sourceKind: "repository-artifact", sourcePath: "release manifest", category: "release-manifest", sensitivity: "configuration", status: "candidate" },
];

const EXCLUSIONS = [
  "auth-tokens", "passwords", "api-keys", "private-keys", ".env files", "emulator/debug logs",
  "raw invitation codes", "unapproved school intake", "unknown collections", "unverified legacy timetable mappings",
];
const frozenTargets = Object.freeze(TARGETS.map((target) => Object.freeze({ ...target })));
const byId = new Map(frozenTargets.map((target) => [target.id, target]));

export function getBackupTargetRegistry() {
  return Object.freeze({
    serviceId: "my-web",
    version: 1,
    targets: frozenTargets,
    exclusions: Object.freeze([...EXCLUSIONS]),
    performsReads: false,
    performsWrites: false,
    authorizesProductionBackup: false,
  });
}

export function getBackupTarget(targetId) {
  return byId.get(targetId) ?? null;
}

export function isManifestTargetAllowed(targetId) {
  const target = getBackupTarget(targetId);
  return Boolean(target && ["candidate", "candidate-metadata-only", "approved-source-only"].includes(target.status));
}
