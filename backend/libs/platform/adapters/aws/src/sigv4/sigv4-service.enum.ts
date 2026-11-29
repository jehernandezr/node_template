/** AWS service name used for signing: the destination verifies it with IAM. */
export enum SigV4Service {
  /** API Gateway, and the ALB or internal API behind it. */
  ExecuteApi = 'execute-api',
  /** Lambda function URL with `AWS_IAM` authorization. */
  Lambda = 'lambda',
  /** VPC Lattice service with `AWS_IAM` auth: the internal API inside the VPC. */
  VpcLattice = 'vpc-lattice-svcs',
}
