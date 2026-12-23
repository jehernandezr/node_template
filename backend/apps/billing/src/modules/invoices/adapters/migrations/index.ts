import type { MigrationClass } from '@platform/persistence';
import { CreateInvoices1796200400000 } from './1796200400000-CreateInvoices.ts';
import { ScheduleInvoiceCollection1796200400001 } from './1796200400001-ScheduleInvoiceCollection.ts';
import { ExpandInvoiceLineParameters1796200400002 } from './1796200400002-ExpandInvoiceLineParameters.ts';
import { AddInvoiceArchive1796200400003 } from './1796200400003-AddInvoiceArchive.ts';

export const invoiceShardMigrations: readonly MigrationClass[] = [
  CreateInvoices1796200400000,
  ScheduleInvoiceCollection1796200400001,
  ExpandInvoiceLineParameters1796200400002,
  AddInvoiceArchive1796200400003,
];
