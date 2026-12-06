import { BuiltArtifactEnvironment } from '../built-artifact-environment.ts';
import { DeployEnvironment } from '../enums/deploy-environment.enum.ts';
import { NodeEnv } from '../enums/node-env.enum.ts';
import { ConfigValidationError } from '../errors/config-validation.error.ts';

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
