import { SandboxElectronicInvoicing } from '../provider/sandbox-electronic-invoicing.ts';
import { runElectronicInvoicingContract } from './utils/index.ts';

runElectronicInvoicingContract(
  'SandboxElectronicInvoicing',
  (credentials, environment) =>
    new SandboxElectronicInvoicing(credentials, environment),
);
