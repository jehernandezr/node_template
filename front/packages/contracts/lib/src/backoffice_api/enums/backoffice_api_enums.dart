// GENERATED, do not edit.
// Source: backend/libs/contracts/*/export/contract.json.
// Regenerate: cd front && dart run contracts_gen
// ignore_for_file: public_member_api_docs

/// Enum `BackofficeApiRpc` of the `backoffice-api` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum BackofficeApiRpc {
  tenantMoveSync('backoffice-api.tenant-move.sync.v1'),
  tenantMoveFinalize('backoffice-api.tenant-move.finalize.v1'),
  tenantMoveAbort('backoffice-api.tenant-move.abort.v1'),
  tenantMovePoint('backoffice-api.tenant-move.point.v1'),
  tenantMoveUnpoint('backoffice-api.tenant-move.unpoint.v1'),
  tenantMoveReopen('backoffice-api.tenant-move.reopen.v1'),
  tenantMoveCleanup('backoffice-api.tenant-move.cleanup.v1'),
  tenantMoveErase('backoffice-api.tenant-move.erase.v1'),
  tenantDirectoryPlace('backoffice-api.tenant-directory.place.v1'),
  tenantDirectoryRemove('backoffice-api.tenant-directory.remove.v1'),
  tenantDirectoryDescribe('backoffice-api.tenant-directory.describe.v1'),
  scheduledJobsList('backoffice-api.jobs.list.v1'),
  scheduledJobRuns('backoffice-api.jobs.runs.v1'),
  scheduledJobRun('backoffice-api.jobs.run.v1'),
  longJobsList('backoffice-api.jobs.long-list.v1'),
  longJobCancel('backoffice-api.jobs.long-cancel.v1'),
  featureFlagsList('backoffice-api.flags.list.v1'),
  featureFlagPut('backoffice-api.flags.put.v1'),
  featureFlagRemove('backoffice-api.flags.remove.v1');

  const BackofficeApiRpc(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static BackofficeApiRpc? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}

/// Enum `BackofficeApiRoute` of the `backoffice-api` contract.
///
/// [tryParse] returns null for values this client does not know,
/// so a new backend value is ignored instead of breaking.
enum BackofficeApiRoute {
  getCompanyConsole('backoffice-api.company.get'),
  listCompanies('backoffice-api.company.list'),
  getOverview('backoffice-api.overview.get'),
  suspendCompany('backoffice-api.company.suspend'),
  reactivateCompany('backoffice-api.company.reactivate'),
  interveneCompanySaga('backoffice-api.company.saga.intervene'),
  moveCompany('backoffice-api.company.move'),
  deleteCompany('backoffice-api.company.delete'),
  listCompanyMoveTargets('backoffice-api.company.move-targets.list'),
  revokeMemberSessions('backoffice-api.company.member.sessions.revoke'),
  listScheduledJobs('backoffice-api.job.list'),
  listScheduledJobRuns('backoffice-api.job.runs.list'),
  runScheduledJob('backoffice-api.job.run'),
  listLongJobs('backoffice-api.job.long.list'),
  cancelLongJob('backoffice-api.job.long.cancel'),
  listServiceFlags('backoffice-api.flag.list'),
  putServiceFlag('backoffice-api.flag.put'),
  removeServiceFlag('backoffice-api.flag.remove'),
  listAgreements('backoffice-api.agreement.list'),
  publishAgreementVersion('backoffice-api.agreement.publish'),
  listReconciliationExceptions('backoffice-api.reconciliation.list'),
  assignReconciliationException('backoffice-api.reconciliation.assign'),
  resolveReconciliationException('backoffice-api.reconciliation.resolve'),
  reconcileBillingPayments('backoffice-api.reconciliation.billing-payments'),
  listRegionSagas('backoffice-api.saga.list'),
  getRegionSaga('backoffice-api.saga.get'),
  listDeadLetterQueues('backoffice-api.dead-letter.list'),
  listDeadLetteredMessages('backoffice-api.dead-letter.messages.list'),
  redriveDeadLetterQueue('backoffice-api.dead-letter.redrive');

  const BackofficeApiRoute(this.wireCode);

  /// Value used by the backend.
  final String wireCode;

  /// Value whose `wireCode` is [code], or null if unknown.
  static BackofficeApiRoute? tryParse(String code) {
    for (final value in values) {
      if (value.wireCode == code) return value;
    }
    return null;
  }
}
