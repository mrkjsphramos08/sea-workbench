import { WORKSPACE_SCHEMA_VERSION } from '../models/types';

// Only published contracts are readable. A future minor version may add scientific
// meaning that this reader cannot preserve; never silently down-convert it.
export function supportsWorkspaceVersion(version: unknown): version is string {
  return typeof version === 'string' &&
    (/^[1-6]\.0\.0$/.test(version) || version === WORKSPACE_SCHEMA_VERSION);
}

export function workspaceVersionError(version: unknown): string {
  return `Unsupported workspace schema version "${String(version)}" (supported: 1.0.0–6.0.0 and ${WORKSPACE_SCHEMA_VERSION}). Use the application that created this file.`;
}
