# The ECS task of the long jobs started with placement task. The service stack registers its task definition with
# the image; here are its role and security group, as the component long-job, and what the processes that claim long
# jobs need to start it: RunTask on its family in the cluster, PassRole on its two roles and the LONG_JOBS_* variables.

locals {
  long_job_family    = "${var.name_prefix}-${local.name}-long-job"
  long_job_launchers = var.long_jobs == null ? [] : [for key, c in local.components : key if c.runtime == "fargate" && !contains(["long-job", "one-off", "migrate"], key)]

  long_jobs_policy = var.long_jobs == null ? {} : {
    long-jobs = jsonencode({
      Version = "2012-10-17"
      Statement = [
        {
          Sid       = "RunLongJobTask"
          Effect    = "Allow"
          Action    = ["ecs:RunTask"]
          Resource  = "arn:${data.aws_partition.common.partition}:ecs:${var.region}:${data.aws_caller_identity.current.account_id}:task-definition/${local.long_job_family}:*"
          Condition = { ArnEquals = { "ecs:cluster" = try(local.platform.ecs_cluster.arn, "") } }
        },
        {
          Sid       = "TagLongJobTask"
          Effect    = "Allow"
          Action    = ["ecs:TagResource"]
          Resource  = "*"
          Condition = { StringEquals = { "ecs:CreateAction" = "RunTask" } }
        },
        {
          Sid       = "PassLongJobRoles"
          Effect    = "Allow"
          Action    = ["iam:PassRole"]
          Resource  = [module.component["long-job"].role_arn, module.component["long-job"].execution_role_arn]
          Condition = { StringEquals = { "iam:PassedToService" = "ecs-tasks.amazonaws.com" } }
        },
      ]
    })
  }

  long_jobs_environment = var.long_jobs == null ? {} : {
    LONG_JOBS_TASK_DEFINITION = local.long_job_family
    LONG_JOBS_CLUSTER         = try(local.platform.ecs_cluster.arn, "")
    LONG_JOBS_SUBNETS         = join(",", local.network.private_subnet_ids)
    LONG_JOBS_SECURITY_GROUPS = join(",", concat([module.component["long-job"].security_group_id], local.data_security_group_ids))
  }
}
