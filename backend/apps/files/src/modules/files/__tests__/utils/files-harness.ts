import type { FileLink } from '@contracts/files';
import type { UserRef } from '@contracts/platform';
import {
  InMemoryFileStorage,
  InMemoryRegionFileCopier,
  MalwareVerdict,
  ServedLinks,
  type SignedUrl,
} from '@platform/files';
import {
  ScriptedMalwareScanner,
  ServedLinkFollower,
} from '@platform/files/test-utils';
import {
  FixedClock,
  InMemoryTransactionManager,
  SequentialIdGenerator,
} from '@platform/kernel/test-utils';
import { RecordingMessageBus } from '@platform/messaging/test-utils';
import { RecordingLogger } from '@platform/observability/test-utils';
import { TenantFanOut } from '@platform/persistence';
import { InMemoryQuotaChecker } from '@platform/quotas/test-utils';
import {
  Redactor,
  RequestContextStore,
  TenantContext,
  Tracing,
} from '@platform/observability';
import { CompleteStoredObjectUseCase } from '../../application/complete-stored-object.use-case.ts';
import { CompleteUploadUseCase } from '../../application/complete-upload.use-case.ts';
import { CreateUploadIntentUseCase } from '../../application/create-upload-intent.use-case.ts';
import { DeleteFileUseCase } from '../../application/delete-file.use-case.ts';
import { GetDownloadLinkUseCase } from '../../application/get-download-link.use-case.ts';
import { GetFileUseCase } from '../../application/get-file.use-case.ts';
import { ExpireAbandonedUploadsUseCase } from '../../application/expire-abandoned-uploads.use-case.ts';
import { InMemoryFileMaintenance } from './doubles/in-memory-file-maintenance.ts';
import { StoreDocumentUseCase } from '../../application/store-document.use-case.ts';
import { ReportStorageUsageUseCase } from '../../application/report-storage-usage.use-case.ts';
import { EraseTenantFilesUseCase } from '../../application/erase-tenant-files.use-case.ts';
import { RecordingUsageRecorder } from './doubles/recording-usage-recorder.ts';
import { DeleteRetainedFilesUseCase } from '../../application/delete-retained-files.use-case.ts';
import { ResolveMalwareScansUseCase } from '../../application/resolve-malware-scans.use-case.ts';
import { InMemoryFileRecordRepository } from './doubles/in-memory-file-record.repository.ts';

/** The files use cases over in-memory records and storage, with a fixed clock and sequential ids. */
export class FilesHarness {
  private static readonly ids = new SequentialIdGenerator();
  static readonly TENANT = FilesHarness.ids.next().toString();
  static readonly OTHER_TENANT = FilesHarness.ids.next().toString();
  static readonly ANA: UserRef = {
    userId: FilesHarness.ids.next().toString(),
    homeTenantId: FilesHarness.TENANT,
  };

  readonly clock = new FixedClock();
  readonly quotas = new InMemoryQuotaChecker();
  readonly usage = new RecordingUsageRecorder();
  readonly transactions = new InMemoryTransactionManager();
  readonly bus = new RecordingMessageBus(this.transactions);
  private readonly context = new RequestContextStore(
    new Tracing(new Redactor()),
  );
  private readonly tenants = new TenantContext(this.context);
  readonly records = new InMemoryFileRecordRepository(this.context);
  readonly links = new ServedLinks(
    'l'.repeat(32),
    'http://files.local',
    this.clock,
  );
  readonly storage = new InMemoryFileStorage(this.links, this.clock);
  /** Finds every upload clean unless a test sets another verdict. */
  readonly scanner = new ScriptedMalwareScanner(MalwareVerdict.Clean);
  /** Follows the signed links as a client would. */
  readonly client = new ServedLinkFollower(this.links, this.storage);
  private readonly ids = new SequentialIdGenerator();

  readonly createIntent = new CreateUploadIntentUseCase(
    this.records,
    this.storage,
    this.transactions,
    this.ids,
    this.clock,
    this.quotas,
  );
  readonly complete = new CompleteUploadUseCase(
    this.records,
    this.storage,
    this.scanner,
    this.bus,
    this.transactions,
    this.clock,
  );
  readonly get = new GetFileUseCase(this.records);
  readonly downloadLink = new GetDownloadLinkUseCase(
    this.records,
    this.storage,
  );
  readonly remove = new DeleteFileUseCase(
    this.records,
    this.storage,
    this.bus,
    this.transactions,
    this.clock,
  );
  private readonly maintenance = new InMemoryFileMaintenance(this.records);
  readonly expireAbandoned = new ExpireAbandonedUploadsUseCase(
    this.maintenance,
    this.storage,
    this.clock,
  );
  readonly reportStorage = new ReportStorageUsageUseCase(
    this.maintenance,
    this.usage,
  );
  readonly completeStored = new CompleteStoredObjectUseCase(
    this.complete,
    new TenantFanOut(this.tenants, new RecordingLogger()),
  );
  readonly resolveScans = new ResolveMalwareScansUseCase(
    this.maintenance,
    this.complete,
    new TenantFanOut(this.tenants, new RecordingLogger()),
  );
  readonly deleteRetained = new DeleteRetainedFilesUseCase(
    this.maintenance,
    this.remove,
    new TenantFanOut(this.tenants, new RecordingLogger()),
    this.clock,
  );
  readonly eraseTenant = new EraseTenantFilesUseCase(
    this.maintenance,
    this.storage,
    new InMemoryRegionFileCopier('local', new Map([['local', this.storage]])),
    this.clock,
  );
  readonly storeDocument = new StoreDocumentUseCase(
    this.records,
    this.storage,
    this.bus,
    this.transactions,
    this.ids,
    this.clock,
  );

  /**
   * Runs work with a tenant in the request context, as the entries do.
   * @param tenantId Tenant of the work.
   * @param fn Work to run.
   * @returns What `fn` returns.
   */
  inTenant<T>(tenantId: string, fn: () => Promise<T>): Promise<T> {
    return this.tenants.run({ tenantId }, fn);
  }

  /**
   * The command of Ana on a file of the main tenant.
   * @param fileId Id of the file.
   * @returns The command.
   */
  command(fileId: string): {
    tenantId: string;
    actor: UserRef;
    fileId: string;
  } {
    return { tenantId: FilesHarness.TENANT, actor: FilesHarness.ANA, fileId };
  }

  /**
   * The storage link a contract link came from, for following it as a client.
   * @param link Link of the contract.
   * @returns The same link with headers as a map and its expiry as a date.
   */
  static signed(link: FileLink | undefined): SignedUrl {
    if (link === undefined) {
      throw new Error('the intent has no such link');
    }
    return {
      url: link.url,
      method: link.method,
      headers: Object.fromEntries(
        link.headers.map((header) => [header.name, header.value]),
      ),
      expiresAt: new Date(link.expiresAt),
    };
  }
}
