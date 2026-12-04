import { BuiltArtifactEnvironment } from '../built-artifact-environment.js';
import { DeployEnvironment } from '../enums/deploy-environment.enum.js';
import { NodeEnv } from '../enums/node-env.enum.js';
import { ConfigValidationError } from '../errors/config-validation.error.js';

describe('BuiltArtifactEnvironment', () => {
  it('reads the environment a process names', () => {
    expect(
      BuiltArtifactEnvironment.of({
        NODE_ENV: NodeEnv.Production,
        DEPLOY_ENVIRONMENT: DeployEnvironment.Staging,
      }),
    ).toBe(DeployEnvironment.Staging);
  });

  it('keeps a development process without an environment local', () => {
    expect(BuiltArtifactEnvironment.of({})).toBe(DeployEnvironment.Local);
    expect(BuiltArtifactEnvironment.of({ NODE_ENV: NodeEnv.Test })).toBe(
      DeployEnvironment.Local,
    );
  });

  it('refuses a built artifact that names no environment', () => {
    expect(() =>
      BuiltArtifactEnvironment.of({ NODE_ENV: NodeEnv.Production }),
    ).toThrow(ConfigValidationError);
    expect(
      BuiltArtifactEnvironment.missing(NodeEnv.Production, undefined),
    ).toBe(true);
    expect(
      BuiltArtifactEnvironment.missing(
        NodeEnv.Production,
        DeployEnvironment.Local,
      ),
    ).toBe(false);
  });
});
