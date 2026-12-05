import { SecretsManagerSecretInitializer } from '@platform/adapters-aws';
import { ProvisionSigningKeysUseCase } from '../../application/use-cases/provision-signing-keys.use-case.js';
import { Es256SigningKeySetGenerator } from '../../adapters/crypto/es256-signing-key-set-generator.js';

/** The Secrets Manager client the secret initializer writes through. */
type SecretsManagerClient = ConstructorParameters<
  typeof SecretsManagerSecretInitializer
>[0];

/** Builds the provisioning of the signing keys over a Secrets Manager client, outside the Nest graph. */
export class ProvisionSigningKeysFactory {
  /**
   * Creates the use case that fills the signing-key secret through the given client.
   * @param client Secrets Manager client of the environment.
   * @returns The use case.
   */
  create(client: SecretsManagerClient): ProvisionSigningKeysUseCase {
    return new ProvisionSigningKeysUseCase(
      new SecretsManagerSecretInitializer(client),
      new Es256SigningKeySetGenerator(),
    );
  }
}
