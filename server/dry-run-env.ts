// The two env names the dry-run MCP wrapper is told its server by; a leaf module, so the catalog can list them without
// loading the wrapper (which imports the catalog through the tool hints).
export const DRY_RUN_UPSTREAM_ENV = "DUSK_DRY_RUN_UPSTREAM";
export const DRY_RUN_NAME_ENV = "DUSK_DRY_RUN_NAME";
