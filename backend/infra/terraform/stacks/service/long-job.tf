# Task definition of the long jobs that run in their own task, when service-base declares them. No ECS service runs
# it: the process that claims such a job starts it with RunTask on this family, with the job id in LONG_JOB_ID, and
# the task runs long-job.mjs, which adopts that job and exits when it settles.

locals {
  long_job_environment = local.long_job == null ? {} : merge(
    {
      OTEL_SERVICE_NAME        = local.component["long-job"].name
      OTEL_RESOURCE_ATTRIBUTES = "service.namespace=${var.name_prefix},deployment.environment=${var.environment}"
      SERVICE_NAME             = local.component["long-job"].name
      NODE_ENV                 = "production"
    },
    local.fargate_environment["long-job"],
  )
}

resource "aws_ecs_task_definition" "long_job" {
  count = local.long_job == null ? 0 : 1

  family                   = local.long_job.family
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = local.long_job.cpu
  memory                   = local.long_job.memory
  execution_role_arn       = local.component["long-job"].execution_role_arn
  task_role_arn            = local.component["long-job"].role_arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "ARM64"
  }

  container_definitions = jsonencode([{
    name                   = local.long_job.container
    image                  = var.image
    essential              = true
    readonlyRootFilesystem = true
    command                = ["node", "long-job.mjs"]
    environment            = [for k, v in local.long_job_environment : { name = k, value = v }]
    secrets                = [for k, v in local.base.fargate_secrets : { name = k, valueFrom = v }]
    linuxParameters        = { initProcessEnabled = true }
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = local.component["long-job"].log_group_name
        "awslogs-region"        = var.region
        "awslogs-stream-prefix" = "app"
      }
    }
  }])

  depends_on = [terraform_data.service_check]
}
