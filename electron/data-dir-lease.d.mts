export interface DataDirLease {
  readonly ownerPid: number;
  readonly delegated: boolean;
  release(): boolean;
}

export interface OwnedDataDirLease extends DataDirLease {
  readonly delegated: false;
  utilityServerLeaseEnvironment(): Readonly<Record<string, string>>;
}

export interface DelegatedDataDirLease extends DataDirLease {
  readonly delegated: true;
}

export declare class DataDirLeaseError extends Error {
  override readonly name: "DataDirLeaseError";
}

export declare function acquireDataDirLease(
  dataDir: string,
  /** `previousServerWaitMs`: how long to wait for a server the last run left to finish exiting; 0 unless set. */
  options?: { legacyDataDir?: string; previousServerWaitMs?: number },
): OwnedDataDirLease;

export declare function acquireDataDirLeaseForProcess(
  dataDir: string,
  environment?: NodeJS.ProcessEnv | Record<string, string | undefined>,
): OwnedDataDirLease | DelegatedDataDirLease;

export declare function clearRecordsFromOtherMachines(
  dataDir: string,
): { path: string; host: string; pid: number }[];

/** `tasklist /FO CSV /NH` for one pid: the program's name, null when no such process, undefined when it can't be read. */
export declare function parseTasklistProgram(output: string, pid: number): string | null | undefined;

/** Whether a live Windows pid still belongs to the server that wrote `owner`. */
export declare function windowsOwnerMatches(
  owner: { pid: number; createdAt: number },
  probes?: {
    program?: (pid: number) => string | null | undefined;
    createdAt?: (pid: number) => number | null;
    ownProgram?: string;
  },
): boolean;
