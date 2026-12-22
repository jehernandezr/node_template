output "service_name" {
  description = "Service these resources belong to."
  value       = local.svc
}

output "service_applied" {
  description = "Whether the service stack of this service has been applied: once true, a later plan that does not find its state fails."
  value       = local.service_applied
}

output "components" {
  description = "Each component by key (api, realtime, worker-<key>, consumer-<key>, one-off, migrate): name, runtime, queue, the role it runs with (role_arn, role_name), the ECS execution role, log group, security group and its own variables (FILES_BUCKET, QUEUE_URL)."
  value = {
    for key, c in local.components : key => {
      name               = c.name
      runtime            = c.runtime
      queue              = c.queue
      role_arn           = module.component[key].role_arn
      role_name          = module.component[key].role_name
      execution_role_arn = module.component[key].execution_role_arn
      log_group_name     = module.component[key].log_group_name
      security_group_id  = module.component[key].security_group_id
      environment        = local.component_environment[key]
    }
  }
}

output "long_job_task" {
  description = "Family, size and container name of the task definition the service stack registers for the long jobs that run in their own task, or null when the service has none."
  value = var.long_jobs == null ? null : {
    family    = local.long_job_family
    cpu       = var.long_jobs.cpu
    memory    = var.long_jobs.memory
    container = "long-job"
  }
}

output "fargate_environment" {
  description = "Environment shared by every Fargate task of the service: the adapter contract, DB_*, VALKEY_* and the service's own variables."
  value       = local.fargate_environment
}

output "lambda_environment" {
  description = "Environment shared by every function of the service: the Fargate one without AWS_REGION, plus SECRETS_MAP with the secrets the function reads at startup."
  value       = local.lambda_environment
}

output "fargate_secrets" {
  description = "Secrets of the Fargate components: variable name to valueFrom. The functions get the same map as SECRETS_MAP in lambda_environment."
  value       = local.fargate_secrets
}

output "lambda_secret_arns" {
  description = "Secrets the functions read at startup."
  value       = local.lambda_secrets
}

output "kms_key_arn" {
  description = "CMK of the logs, and of the environment variables and async DLQs of the functions."
  value       = local.logs_kms_key_arn
}

output "data_security_group_ids" {
  description = "Security groups that open the database, Valkey and OpenObserve to the components."
  value       = local.data_security_group_ids
}

output "enable_execute_command" {
  description = "Whether the task roles may use ECS Exec, so the service stack enables it on the ECS services."
  value       = var.enable_execute_command
}

output "one_off_task" {
  description = "What the pipeline needs to register and run a one-off task with the new image: cluster, subnets, security groups, roles, log group, size, environment and secrets. The environment is the one every Fargate task of the service gets, with the app role as DB_USER."
  value       = local.one_off_tasks["one-off"]
}

output "migrate_task" {
  description = "What the pipeline needs to register and run the migrate task with the new image, in the shape of one_off_task. It has its own roles and log group, and its environment is the one every Fargate task of the service gets with the owner role as DB_USER."
  value       = local.one_off_tasks["migrate"]
}

output "one_off_tasks" {
  description = "The tasks of one_off_tasks by name, in the shape of one_off_task plus phase and fills (secret name to ARN): the pipeline runs each before_migrate task while a secret it fills has no version, and each after_services task once every service is deployed."
  value       = local.named_one_off_tasks
}
