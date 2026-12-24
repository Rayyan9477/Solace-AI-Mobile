/**
 * Repository Provider.
 *
 * @description Owns the SQLite singleton and exposes the five domain
 *   repositories + the sync queue via React context. While the underlying
 *   database is still bootstrapping (`isReady = false`), the hook returns
 *   no-op repositories so consumers can render placeholders without
 *   crashing during cold-start.
 *
 *   Wiring order in `App.tsx`:
 *     `AuthProvider > RepositoryProvider > ThemeProvider`
 *
 * @module app/providers
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import { openDatabase } from "../../shared/data/db";
import type { Recovery, WebDatabase } from "../../shared/data/webDatabase";
import {
  createSqliteChatRepository,
  type ChatRepository,
} from "../../shared/data/repositories/ChatRepository";
import {
  createSqliteInboxRepository,
  type InboxRepository,
} from "../../shared/data/repositories/InboxRepository";
import {
  createSqliteJournalRepository,
  type JournalRepository,
} from "../../shared/data/repositories/JournalRepository";
import {
  createSqliteMindfulRepository,
  type MindfulRepository,
} from "../../shared/data/repositories/MindfulRepository";
import {
  createSqliteMoodRepository,
  type MoodRepository,
} from "../../shared/data/repositories/MoodRepository";
import {
  createSqliteSettingsRepository,
  type SettingsRepository,
} from "../../shared/data/repositories/SettingsRepository";
import { createSqliteDraftRepository, type DraftRepository } from "../../shared/data/repositories/DraftRepository";
import {
  createSqliteSleepRepository,
  type SleepRepository,
} from "../../shared/data/repositories/SleepRepository";
import {
  createSqliteThoughtRecordRepository,
  type ThoughtRecordRepository,
} from "../../shared/data/repositories/ThoughtRecordRepository";
import { logSilentFailure } from "../../shared/utils/logSilentFailure";
import { erasePersonalData, exportPersonalData } from "../../shared/data/personalData";
import {
  createNoopSyncQueue,
  createSyncQueue,
  type SyncQueue,
} from "../../shared/services/sync";

/** Aggregate exposed to consumers via {@link useRepositories}. */
export interface Repositories {
  readonly mood: MoodRepository;
  readonly journal: JournalRepository;
  readonly sleep: SleepRepository;
  readonly chat: ChatRepository;
  readonly settings: SettingsRepository;
  readonly drafts: DraftRepository;
  readonly mindful: MindfulRepository;
  readonly thoughts: ThoughtRecordRepository;
  readonly inbox: InboxRepository;
  /** Everything saved on this device for this account, as JSON. */
  readonly exportData: () => Promise<string>;
  readonly eraseData: () => Promise<void>;
  readonly syncQueue: SyncQueue;
  /** True once the SQLite migration has finished. */
  readonly isReady: boolean;
  /** The storage could not be opened. `isReady` stays false until a retry works. */
  readonly failed: boolean;
  readonly retry: () => void;
  /** Still opening, which can take a while on a slow connection. */
  readonly isOpening?: boolean;
  /** The file was damaged, and something else is in its place. Browsers only. */
  readonly recovery?: Recovery | null;
  /** Once somebody has read about it. */
  readonly forgetDamaged?: () => Promise<void>;
}

const NOOP_REPOSITORIES: Repositories = buildNoopRepositories();

const RepositoryContext = createContext<Repositories>(NOOP_REPOSITORIES);

/** Apart from the repositories: a page that cannot be read is no new storage. */
interface ReadTrouble {
  /** The last thing that was read could not be. */
  readonly hasTrouble: boolean;
  readonly report: (hasTrouble: boolean) => void;
}
const ReadTroubleContext = createContext<ReadTrouble>({
  hasTrouble: false,
  report: () => undefined,
});
export const useReadTrouble = (): ReadTrouble => useContext(ReadTroubleContext);

/** Props accepted by {@link RepositoryProvider}. */
export interface RepositoryProviderProps {
  readonly children: React.ReactNode;
  /** Which database to use; changing it switches to that one. Null: none. */
  readonly databaseName?: string | null;
}

/**
 * Provider that opens the SQLite DB once on mount, instantiates each
 * repository, and exposes them to descendants via `useRepositories()`.
 */
export function RepositoryProvider(
  props: RepositoryProviderProps,
): React.ReactElement {
  const { children, databaseName } = props;
  const [repos, setRepos] = useState<Repositories>(NOOP_REPOSITORIES);
  const [attempt, setAttempt] = useState(0);
  const [hasTrouble, report] = useState(false);

  useEffect(() => {
    let cancelled = false;
    report(false);
    if (databaseName === null) {
      setRepos(NOOP_REPOSITORIES);
      return undefined;
    }

    // Drop the previous account's data at once, not when the next one is ready.
    let open: (repositories: Repositories) => void = () => undefined;
    let giveUp: (reason: Error) => void = () => undefined;
    const opened = new Promise<Repositories>((resolve, reject) => {
      open = resolve;
      giveUp = reject;
    });
    // Whoever waits for it hears of a failure. If nobody does, that is fine.
    opened.catch(() => undefined);
    setRepos(createWaitingRepositories(opened));

    (async () => {
      try {
        const db = await openDatabase(databaseName);
        if (cancelled) return;
        const syncQueue = createSyncQueue({ db });
        try {
          await syncQueue.hydrate();
        } catch {
          // Hydration failure must not block app boot — the queue still
          // accepts new tasks and the durable rows will be picked up next
          // launch.
        }
        if (cancelled) return;
        const repositories: Repositories = {
          mood: createSqliteMoodRepository(db),
          journal: createSqliteJournalRepository(db),
          sleep: createSqliteSleepRepository(db),
          chat: createSqliteChatRepository(db),
          settings: createSqliteSettingsRepository(db),
          drafts: createSqliteDraftRepository(db),
          mindful: createSqliteMindfulRepository(db),
          thoughts: createSqliteThoughtRecordRepository(db),
          inbox: createSqliteInboxRepository(db),
          exportData: () => exportPersonalData(db),
          eraseData: () => erasePersonalData(db),
          syncQueue,
          isReady: true,
          failed: false,
          retry: () => setAttempt((count) => count + 1),
          recovery: (db as Partial<WebDatabase>).recovery,
          forgetDamaged: async () => {
            await (db as Partial<WebDatabase>).forgetDamagedAsync?.();
            setRepos((current) => ({ ...current, recovery: null }));
          },
        };
        open(repositories);
        setRepos(repositories);
      } catch (err) {
        // Keep the no-op repositories, so that what needs no storage (crisis
        // support above all) still works. `AppNotices` tells the person.
        logSilentFailure("openDatabase", err);
        giveUp(new Error("The storage could not be opened"));
        if (cancelled) return;
        setRepos({
          ...NOOP_REPOSITORIES,
          failed: true,
          retry: () => setAttempt((count) => count + 1),
        });
      }
    })();
    return () => {
      cancelled = true;
      // What was meant for one account must not end up in the next one's.
      giveUp(new Error("Another account's storage was opened"));
    };
  }, [attempt, databaseName]);

  const value = useMemo<Repositories>(() => repos, [repos]);

  const trouble = useMemo<ReadTrouble>(() => ({ hasTrouble, report }), [hasTrouble]);

  return React.createElement(
    RepositoryContext.Provider,
    { value },
    React.createElement(ReadTroubleContext.Provider, { value: trouble }, children),
  );
}

/**
 * Access the repository bundle from any descendant of
 * {@link RepositoryProvider}. Returns the no-op bundle when called outside a
 * provider (e.g. in tests that don't wrap their tree).
 */
export function useRepositories(): Repositories {
  return useContext(RepositoryContext);
}

/** Exported for tests + other providers that need the bare no-op surface. */
export function getNoopRepositories(): Repositories {
  return NOOP_REPOSITORIES;
}

const WAITING = ["mood", "journal", "sleep", "chat", "settings", "drafts", "mindful", "thoughts", "inbox"] as const;
/** Reads answer "nothing yet" at once; pages load again when it is ready. */
const WRITES = /^(create|update|delete|set|save|append|add|mark)/;

/**
 * Stands in while the storage opens, which can take seconds on a slow phone.
 * Something saved meanwhile is saved as soon as it can be, instead of failing.
 */
function createWaitingRepositories(opened: Promise<Repositories>): Repositories {
  const waiting = { ...NOOP_REPOSITORIES, isOpening: true } as Record<string, unknown>;
  for (const name of WAITING) {
    waiting[name] = new Proxy(NOOP_REPOSITORIES[name], {
      get(target, method) {
        if (typeof method !== "string" || !WRITES.test(method)) {
          return Reflect.get(target, method);
        }
        return async (...args: unknown[]) => {
          const repository = (await opened)[name] as unknown as Record<
            string,
            (...values: unknown[]) => unknown
          >;
          return repository[method]!(...args);
        };
      },
    });
  }
  return waiting as unknown as Repositories;
}

function buildNoopRepositories(): Repositories {
  const notReady = async (): Promise<never> => {
    throw new Error("Repositories not ready");
  };
  const noopMood: MoodRepository = {
    list: async () => [],
    byId: async () => null,
    create: async () => {
      throw new Error("Repositories not ready");
    },
    update: async () => {
      throw new Error("Repositories not ready");
    },
    delete: async () => undefined,
    getStreak: async () => 0,
    getCalendar: async () => [],
  };
  const noopJournal: JournalRepository = {
    list: async () => [],
    byId: async () => null,
    create: async () => {
      throw new Error("Repositories not ready");
    },
    update: async () => {
      throw new Error("Repositories not ready");
    },
    delete: async () => undefined,
    count: async () => 0,
  };
  const noopSleep: SleepRepository = {
    list: async () => [],
    byId: async () => null,
    byDate: async () => null,
    create: async () => {
      throw new Error("Repositories not ready");
    },
    update: async () => {
      throw new Error("Repositories not ready");
    },
    delete: async () => undefined,
    averageDurationMs: async () => null,
  };
  const noopChat: ChatRepository = {
    listConversations: async () => [],
    conversationById: async () => null,
    createConversation: async () => {
      throw new Error("Repositories not ready");
    },
    deleteConversation: async () => undefined,
    listMessages: async () => [],
    appendMessage: async () => {
      throw new Error("Repositories not ready");
    },
    deleteMessage: async () => undefined,
  };
  const noopSettings: SettingsRepository = {
    get: async () => null,
    getValue: async () => null,
    set: async () => {
      throw new Error("Repositories not ready");
    },
    delete: async () => undefined,
    getAll: async () => [],
  };
  const noopMindful: MindfulRepository = {
    list: async () => [],
    byId: async () => null,
    create: async () => {
      throw new Error("Repositories not ready");
    },
    totalDurationMs: async () => 0,
    count: async () => 0,
  };
  return {
    mood: noopMood,
    journal: noopJournal,
    sleep: noopSleep,
    chat: noopChat,
    settings: noopSettings,
    drafts: { keep: async () => undefined, read: async () => null },
    mindful: noopMindful,
    thoughts: {
      byId: async () => null,
      delete: notReady,
      list: async () => [],
      save: notReady,
    },
    exportData: notReady,
    eraseData: notReady,
    inbox: {
      add: notReady,
      has: async () => false,
      list: async () => [],
      markAllRead: notReady,
      markRead: notReady,
      subscribe: () => () => undefined,
      unreadCount: async () => 0,
    },
    syncQueue: createNoopSyncQueue(),
    isReady: false,
    failed: false,
    retry: () => undefined,
  };
}
