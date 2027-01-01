/** What a cloud's processor is spent on, measured on the machine by its watch service and read at every look of the mining
 *  guard. The names in it were chosen by whoever runs the programs: text to show, never to act on. */
export interface MachineUse {
  /** when the control plane read it */
  at: number;
  /** processors the machine has */
  cores: number;
  /** a debugger was attached to a busy program within the last hour */
  traced: boolean;
  /** the watch ran out of time several looks in a row */
  unjudged: boolean;
  /** the last ten minutes and the last hour */
  ten: ProcessorUse;
  hour: ProcessorUse;
}
/** seconds of one processor; a machine with two of them has 1200 to spend in ten minutes */
export interface ProcessorUse {
  /** minutes the watch saw of this window; fewer than 10 or 60 after a start */
  minutes: number;
  /** the home's own server and edge, and the machine's system services */
  home: number;
  /** what the home started: bots' turns, jobs and their tools */
  turns: number;
  /** docker containers, the bots' computers among them */
  computers: number;
  /** browsers, outside docker */
  browsers: number;
  /** everything else: programs that left the turn that started them, or that nobody's turn started */
  other: number;
  /** the program under `other` that used the most */
  top: OtherProgram | null;
}
export interface OtherProgram {
  /** the program file's name, at most 24 of A-Z a-z 0-9 . _ + -; null unless `outside` or `steady`, since people name files after people */
  name: string | null;
  seconds: number;
  /** processors it used on average */
  cores: number;
  /** its own memory (anonymous, shared and huge pages) */
  memoryMb: number;
  /** its parent is gone, so it outlived whatever started it */
  orphan: boolean;
  /** it keeps a connection to a public address */
  outside: boolean;
  /** its use of the machine was even for ten minutes, as a miner's is, and as a local model's or a training run's is too */
  steady: boolean;
}
