/** Who a client of the test cluster connects as. */
export enum ValkeyClusterUser {
  /** The service user, with the ACL Terraform gives each service, authenticated through the IAM token path. */
  Service = 'service',
  /** The default user, without authentication, as a service that reads the shared `auth:*` state. */
  Default = 'default',
}
