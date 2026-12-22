# The KMS keys of @platform/keys. The data key wraps the data keys of FieldCipher, with the tenant in the encryption
# context, so CloudTrail shows which tenant each call served; the signing key signs tokens that readers check offline
# with its public key. Every component but migrate gets the grant; every component gets the variable, because migrate
# validates the same configuration as the service.

module "data_kms" {
  count  = var.keys.data ? 1 : 0
  source = "../../modules/kms-key"

  alias       = "${var.name_prefix}-${local.name}-data"
  description = "Data keys of the encrypted fields of ${local.svc} in ${var.name_prefix}"
}

module "signing_kms" {
  count  = var.keys.signing ? 1 : 0
  source = "../../modules/kms-key"

  alias       = "${var.name_prefix}-${local.name}-signing"
  description = "Signing key of the tokens of ${local.svc} in ${var.name_prefix}"
  key_spec    = "ECC_NIST_P256"
}

locals {
  keys_statements = concat(
    [for key in module.data_kms : {
      Sid      = "FieldDataKeys"
      Effect   = "Allow"
      Action   = ["kms:GenerateDataKey", "kms:Decrypt"]
      Resource = key.arn
    }],
    [for key in module.signing_kms : {
      Sid      = "SignTokens"
      Effect   = "Allow"
      Action   = ["kms:Sign", "kms:GetPublicKey"]
      Resource = key.arn
    }],
  )

  keys_policy = length(local.keys_statements) == 0 ? {} : {
    keys = jsonencode({ Version = "2012-10-17", Statement = local.keys_statements })
  }

  keys_environment = merge(
    { for key in module.data_kms : "KEYS_DATA_KEY_ARN" => key.arn },
    { for key in module.signing_kms : "KEYS_SIGNING_KEY_ARN" => key.arn },
  )
}
