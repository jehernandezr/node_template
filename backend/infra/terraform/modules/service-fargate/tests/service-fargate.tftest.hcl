# Tests for the service-fargate module with mocked providers: they touch neither AWS nor a backend.
# Run: terraform init -backend=false && terraform test

mock_provider "aws" {
  mock_data "aws_iam_policy_document" {
    defaults = { json = "{\"Version\":\"2012-10-17\",\"Statement\":[]}" }
  }
  mock_data "aws_region" {
    defaults = { region = "us-east-1", name = "us-east-1" }
  }
  mock_data "aws_partition" {
    defaults = { partition = "aws" }
  }
  mock_data "aws_caller_identity" {
    defaults = { account_id = "123456789012" }
  }
}

variables {
  name_prefix  = "nt-dev"
  service_name = "tasks"
  environment  = "dev"
  cluster_arn  = "arn:aws:ecs:us-east-1:123456789012:cluster/nt-dev"
  cluster_name = "nt-dev"
  vpc_id       = "vpc-0123456789abcdef0"
  subnet_ids   = ["subnet-0123456789abcdef0"]
  image        = "123456789012.dkr.ecr.us-east-1.amazonaws.com/tasks@sha256:0000000000000000000000000000000000000000000000000000000000000000"

  execution_role_arn = "arn:aws:iam::123456789012:role/nt-dev-tasks-execution"
  task_role_arn      = "arn:aws:iam::123456789012:role/nt-dev-tasks-task"
  log_group_name     = "/ecs/nt-dev/tasks"
  security_group_id  = "sg-0tasks"
}

run "worker_runs_worker_entry_point_by_default" {
  command = plan

  assert {
    condition     = jsondecode(aws_ecs_task_definition.this.container_definitions)[0].command == ["node", "worker.mjs"]
    error_message = "A task without container_port must run node worker.mjs unless command is set."
  }
}

run "the_apply_waits_for_a_stable_service_with_the_circuit_breaker" {
  command = plan

  assert {
    condition     = aws_ecs_service.this.wait_for_steady_state && aws_ecs_service.this.deployment_circuit_breaker[0].enable && aws_ecs_service.this.deployment_circuit_breaker[0].rollback
    error_message = "A deploy waits for the service to be stable, and ECS rolls back a deployment that does not stabilize."
  }
}

run "api_keeps_the_image_command" {
  command = plan

  variables {
    container_port = 3000
  }

  assert {
    condition     = !contains(keys(jsondecode(aws_ecs_task_definition.this.container_definitions)[0]), "command")
    error_message = "A task with container_port must run the image command, node http.mjs."
  }
}

run "explicit_command_wins" {
  command = plan

  variables {
    command = ["node", "seed.mjs"]
  }

  assert {
    condition     = jsondecode(aws_ecs_task_definition.this.container_definitions)[0].command == ["node", "seed.mjs"]
    error_message = "An explicit command must replace the default."
  }
}

run "target_groups_get_a_short_prefix_with_the_longest_real_name_prefix" {
  command = plan

  variables {
    name_prefix           = "node-template-staging"
    service_name          = "notifications-api"
    container_port        = 3000
    enable_load_balancer  = true
    alb_listener_arn      = "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/nt-api/1/2"
    alb_security_group_id = "sg-0api"
    path_patterns         = ["/v1/notifications"]
  }

  assert {
    condition     = output.target_group_name_prefix == "notif-" && aws_lb_target_group.this[0].name_prefix == "notif-"
    error_message = "The target group takes a prefix of at most 6 characters and AWS adds a unique suffix, so the API and realtime of one service never collide and the name never ends in a hyphen."
  }
}

run "the_task_runs_with_the_roles_and_log_group_it_is_given" {
  command = plan

  assert {
    condition = (
      aws_ecs_task_definition.this.execution_role_arn == var.execution_role_arn &&
      aws_ecs_task_definition.this.task_role_arn == var.task_role_arn &&
      jsondecode(aws_ecs_task_definition.this.container_definitions)[0].logConfiguration.options["awslogs-group"] == var.log_group_name
    )
    error_message = "The task definition uses the roles and the log group of component-base instead of creating its own."
  }

  assert {
    condition     = contains(aws_ecs_service.this.network_configuration[0].security_groups, var.security_group_id)
    error_message = "The tasks join the security group of component-base."
  }
}

run "registers_the_tasks_in_the_lattice_target_group_on_the_lattice_port" {
  command = plan

  variables {
    container_port = 3000
    lattice = {
      target_group_arn        = "arn:aws:vpc-lattice:us-east-1:123456789012:targetgroup/tg-0123"
      infrastructure_role_arn = "arn:aws:iam::123456789012:role/nt-dev-ecs-lattice"
      container_port          = 3001
    }
  }

  assert {
    condition = one([
      for mapping in jsondecode(aws_ecs_task_definition.this.container_definitions)[0].portMappings : mapping.containerPort
      if mapping.name == one(aws_ecs_service.this.vpc_lattice_configurations).port_name
    ]) == 3001
    error_message = "ECS registers the Lattice target port, not the container port the ALB reaches, by its name."
  }

  assert {
    condition = contains(
      jsondecode(aws_ecs_task_definition.this.container_definitions)[0].environment,
      { name = "LATTICE_PORT", value = "3001" },
    )
    error_message = "The app listens for Lattice on the port it reads from LATTICE_PORT."
  }

  assert {
    condition     = one(aws_ecs_service.this.vpc_lattice_configurations).target_group_arn == "arn:aws:vpc-lattice:us-east-1:123456789012:targetgroup/tg-0123" && one(aws_ecs_service.this.vpc_lattice_configurations).role_arn == "arn:aws:iam::123456789012:role/nt-dev-ecs-lattice"
    error_message = "The tasks join the given target group through the ECS infrastructure role."
  }
}

run "rejects_a_lattice_port_equal_to_the_container_port" {
  command = plan

  variables {
    container_port = 3000
    lattice = {
      target_group_arn        = "arn:aws:vpc-lattice:us-east-1:123456789012:targetgroup/tg-0123"
      infrastructure_role_arn = "arn:aws:iam::123456789012:role/nt-dev-ecs-lattice"
      container_port          = 3000
    }
  }

  expect_failures = [terraform_data.input_check]
}

run "registers_nothing_in_lattice_by_default" {
  command = plan

  variables {
    container_port = 3000
  }

  assert {
    condition     = length(aws_ecs_service.this.vpc_lattice_configurations) == 0
    error_message = "Without lattice the service joins no Lattice target group."
  }

  assert {
    condition     = length(jsondecode(aws_ecs_task_definition.this.container_definitions)[0].portMappings) == 1 && !contains([for variable in jsondecode(aws_ecs_task_definition.this.container_definitions)[0].environment : variable.name], "LATTICE_PORT")
    error_message = "Without lattice the container maps one port and has no LATTICE_PORT."
  }
}

run "lists_the_names_of_the_environment_the_container_starts_with" {
  command = plan

  variables {
    environment_variables = { QUEUE_URL = "https://sqs.us-east-1.amazonaws.com/123456789012/q" }
    secrets               = { IDENTITY_DATA_KEY = "arn:aws:secretsmanager:us-east-1:123456789012:secret:k" }
  }

  assert {
    condition     = output.environment_names == sort([for variable in jsondecode(aws_ecs_task_definition.this.container_definitions)[0].environment : variable.name])
    error_message = "environment_names lists exactly the variables of the application container."
  }

  assert {
    condition     = contains(output.environment_names, "QUEUE_URL") && contains(output.environment_names, "NODE_ENV") && !contains(output.environment_names, "IDENTITY_DATA_KEY")
    error_message = "environment_names carries the given variables and the module's own, and no secret."
  }

  assert {
    condition     = output.secret_names == sort([for secret in jsondecode(aws_ecs_task_definition.this.container_definitions)[0].secrets : secret.name]) && output.secret_names == tolist(["IDENTITY_DATA_KEY"])
    error_message = "secret_names lists exactly the secrets of the application container."
  }
}

run "the_listener_rule_requires_the_headers_it_is_given" {
  command = plan

  variables {
    container_port             = 3000
    enable_load_balancer       = true
    alb_listener_arn           = "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/nt-rt/1/3"
    alb_security_group_id      = "sg-0rt"
    path_patterns              = ["/v1/notifications/stream", "/socket.io/*"]
    listener_rule_http_headers = { "X-Origin-Verify" = ["current-origin-value", "previous-origin-value"] }
  }

  assert {
    condition     = nonsensitive(one([for c in aws_lb_listener_rule.this[0].condition : c.http_header if length(c.http_header) > 0])[0].http_header_name == "X-Origin-Verify" && length(one([for c in aws_lb_listener_rule.this[0].condition : c.http_header if length(c.http_header) > 0])[0].values) == 2)
    error_message = "The listener rule requires X-Origin-Verify with the current and previous values."
  }

  assert {
    condition     = nonsensitive(length([for c in aws_lb_listener_rule.this[0].condition : c if length(c.path_pattern) > 0])) == 1 && output.listener_rule_http_header_names == tolist(["X-Origin-Verify"])
    error_message = "The header condition comes on top of the path condition."
  }
}

run "the_listener_rule_requires_no_header_by_default" {
  command = plan

  variables {
    container_port        = 3000
    enable_load_balancer  = true
    alb_listener_arn      = "arn:aws:elasticloadbalancing:us-east-1:123456789012:listener/app/nt-api/1/2"
    alb_security_group_id = "sg-0api"
    path_patterns         = ["/v1/tasks"]
  }

  assert {
    condition     = length([for c in aws_lb_listener_rule.this[0].condition : c if length(c.http_header) > 0]) == 0 && length(output.listener_rule_http_header_names) == 0
    error_message = "Without listener_rule_http_headers the rule matches its paths alone."
  }
}
